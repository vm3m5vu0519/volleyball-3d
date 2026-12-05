# 素體改裝共用工具（Blender 無頭模式用）
# 注意：不要呼叫 bpy.ops.wm.read_factory_settings()，VRM 外掛會被關掉。
import bpy, os, shutil, math, tempfile
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
TMP = os.path.join(tempfile.gettempdir(), 'vb3d-chara-vrm')
os.makedirs(TMP, exist_ok=True)


def clear_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.armatures, bpy.data.materials, bpy.data.images,
                 bpy.data.cameras, bpy.data.lights, bpy.data.actions):
        for b in list(coll):
            if b.users == 0:
                coll.remove(b)
    try:
        bpy.ops.outliner.orphans_purge(do_recursive=True)
    except Exception:
        pass


def import_vrm(path):
    """匯入 .vrm 或 .vrm.wasm（後者先複製到暫存資料夾改名）。回傳 (骨架, [網格])。"""
    src = path
    if not path.lower().endswith('.vrm'):
        src = os.path.join(TMP, os.path.basename(path).replace('.vrm.wasm', '') + '.vrm')
        shutil.copyfile(path, src)
    # 外掛匯入時會把視圖切成材質預覽；算圖引擎是 Workbench 時沒有這個選項會失敗，先切回 EEVEE
    eng = bpy.context.scene.render.engine
    bpy.context.scene.render.engine = "BLENDER_EEVEE"
    before = set(bpy.data.objects)
    bpy.ops.import_scene.vrm(filepath=src)
    bpy.context.scene.render.engine = eng
    new = [o for o in bpy.data.objects if o not in before]
    arm = next((o for o in new if o.type == 'ARMATURE'), None)
    meshes = [o for o in new if o.type == 'MESH']
    return arm, meshes


def bounds(objs):
    lo = Vector((1e9, 1e9, 1e9)); hi = Vector((-1e9, -1e9, -1e9))
    dg = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        if o.type != 'MESH':
            continue
        ev = o.evaluated_get(dg)
        for c in ev.bound_box:
            w = ev.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
    return lo, hi


def setup_render(w=768, h=1152, bg=(0.78, 0.79, 0.76)):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sh = sc.display.shading
    sh.light = 'FLAT'
    sh.color_type = 'TEXTURE'
    sh.show_backface_culling = False
    sh.show_object_outline = False
    sc.render.resolution_x = w; sc.render.resolution_y = h
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    sc.render.image_settings.file_format = 'PNG'
    sc.view_settings.view_transform = 'Standard'
    if sc.world is None:
        sc.world = bpy.data.worlds.new('w')
    sc.world.use_nodes = False
    sc.world.color = bg
    try:
        sc.display.render_aa = '8'
    except Exception:
        pass


def shot(path, center, dist_dir, ortho_scale, w=None, h=None):
    """正交相機：center 是看的點，dist_dir 是相機相對方向（單位向量）。"""
    sc = bpy.context.scene
    if w: sc.render.resolution_x = w
    if h: sc.render.resolution_y = h
    cam = bpy.data.objects.get('_cam')
    if cam is None:
        cam = bpy.data.objects.new('_cam', bpy.data.cameras.new('_cam'))
        sc.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = ortho_scale
    cam.data.clip_start = 0.01; cam.data.clip_end = 100
    d = Vector(dist_dir).normalized()
    cam.location = Vector(center) + d * 10
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = cam
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


# ───────── 貼圖：依「模型上的位置」上色 ─────────
import numpy as np


def img_get(img):
    w, h = img.size
    a = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(h, w, 4)   # 第 0 列是 v=0（下緣）


def img_set(img, arr, save_as=None):
    img.pixels.foreach_set(arr.astype(np.float32).ravel())
    img.update()
    if save_as:   # 另存一份方便檢查
        cp = img.copy(); cp.filepath_raw = save_as; cp.file_format = 'PNG'; cp.save(); bpy.data.images.remove(cp)
    # 匯入的貼圖是包在檔案裡的；要重新打包，匯出時才會帶到改過的像素
    if img.packed_file:
        img.pack()
    elif save_as:
        img.filepath_raw = save_as; img.file_format = 'PNG'; img.save()


def uv_islands(me):
    """每個多邊形屬於哪個 UV 島（用四捨五入的 UV 座標做併查集）。"""
    uv = me.uv_layers.active.data
    parent = {}
    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    keys = []
    for p in me.polygons:
        ks = [(round(uv[l].uv.x, 4), round(uv[l].uv.y, 4)) for l in p.loop_indices]
        for k in ks: parent.setdefault(k, k)
        r = find(ks[0])
        for k in ks[1:]:
            parent[find(k)] = r
        keys.append(ks[0])
    roots = [find(k) for k in keys]
    ids = {}
    return np.array([ids.setdefault(r, len(ids)) for r in roots], dtype=np.int32)


def uv_gbuffer(obj, slot, W, H, poly_tag=None):
    """把某個材質的三角形攤到 UV 空間，回傳每個像素對應的模型位置、法線、標記、遮罩。"""
    me = obj.data
    me.calc_loop_triangles()
    mw = obj.matrix_world
    co = np.array([mw @ v.co for v in me.vertices], dtype=np.float32)
    m3 = mw.to_3x3()   # 物件可能帶旋轉，法線也要轉到世界座標
    vn = np.array([m3 @ v.normal for v in me.vertices], dtype=np.float32)
    uvl = np.empty(len(me.loops) * 2, dtype=np.float32)
    me.uv_layers.active.data.foreach_get('uv', uvl)
    uvl = uvl.reshape(-1, 2)
    P = np.zeros((H, W, 3), np.float32); N = np.zeros((H, W, 3), np.float32)
    T = np.full((H, W), -1, np.int32); M = np.zeros((H, W), bool)
    for lt in me.loop_triangles:
        if lt.material_index != slot: continue
        uv = uvl[list(lt.loops)] * (W, H)
        vi = list(lt.vertices)
        x0 = max(int(np.floor(uv[:, 0].min())) - 1, 0); x1 = min(int(np.ceil(uv[:, 0].max())) + 1, W - 1)
        y0 = max(int(np.floor(uv[:, 1].min())) - 1, 0); y1 = min(int(np.ceil(uv[:, 1].max())) + 1, H - 1)
        if x1 < x0 or y1 < y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        (ax, ay), (bx, by), (cx, cy) = uv
        den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(den) < 1e-9: continue
        w0 = ((by - cy) * (gx - cx) + (cx - bx) * (gy - cy)) / den
        w1 = ((cy - ay) * (gx - cx) + (ax - cx) * (gy - cy)) / den
        w2 = 1 - w0 - w1
        e = -0.08
        ins = (w0 >= e) & (w1 >= e) & (w2 >= e)
        if not ins.any(): continue
        ys, xs = np.nonzero(ins)
        b = np.stack([w0[ins], w1[ins], w2[ins]], 1)
        ys += y0; xs += x0
        P[ys, xs] = b @ co[vi]
        N[ys, xs] = b @ vn[vi]
        M[ys, xs] = True
        if poly_tag is not None:
            T[ys, xs] = poly_tag[lt.polygon_index]
    return P, N, T, M


def dilate(arr, mask, n=4):
    """把上過色的像素往外擴幾圈，避免 UV 接縫露出底色。"""
    arr = arr.copy(); mask = mask.copy()
    for _ in range(n):
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            sm = np.roll(mask, (dy, dx), (0, 1)); sa = np.roll(arr, (dy, dx), (0, 1))
            take = sm & ~mask
            arr[take] = sa[take]; mask |= take
    return arr


def main_image(mat):
    best = None
    for nd in mat.node_tree.nodes:
        if nd.type == 'TEX_IMAGE' and nd.image and nd.image.size[0] > 8 and 'Matcap' not in nd.image.name \
           and not nd.image.name.endswith(('_nml', '_spe', '_out')):
            best = nd.image
    return best


def slot_of(obj, key):
    for i, s in enumerate(obj.material_slots):
        if s.material and key in s.material.name:
            return i, s.material
    raise KeyError(key)


def set_mtoon_color(mat, base=None, shade=None):
    mt = mat.vrm_addon_extension.mtoon1
    if base is not None:
        mt.pbr_metallic_roughness.base_color_factor = (*base, 1.0)
    if shade is not None:
        mt.extensions.vrmc_materials_mtoon.shade_color_factor = shade


def set_mtoon_image(mat, img):
    mt = mat.vrm_addon_extension.mtoon1
    mt.pbr_metallic_roughness.base_color_texture.index.source = img
    mt.extensions.vrmc_materials_mtoon.shade_multiply_texture.index.source = img


def delete_faces(obj, pred):
    """刪掉 pred(多邊形) 為真的面，連帶清掉沒人用的頂點。"""
    import bmesh
    bm = bmesh.new(); bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table()
    kill = [f for f in bm.faces if pred(f)]
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    bm.to_mesh(obj.data); bm.free()
    obj.data.update()
    return len(kill)


def render_eevee(w=768, h=1152, bg=(0.78, 0.79, 0.76)):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    try:
        sc.eevee.taa_render_samples = 16
    except Exception:
        pass
    sc.render.resolution_x = w; sc.render.resolution_y = h
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    sc.render.image_settings.file_format = 'PNG'
    sc.view_settings.view_transform = 'Standard'
    if sc.world is None:
        sc.world = bpy.data.worlds.new('w')
    sc.world.use_nodes = True
    bgn = sc.world.node_tree.nodes.get('Background')
    if bgn:
        bgn.inputs[0].default_value = (*bg, 1); bgn.inputs[1].default_value = 1.0
    if bpy.data.objects.get('_sun') is None:
        sun = bpy.data.objects.new('_sun', bpy.data.lights.new('_sun', 'SUN'))
        sun.data.energy = 2.5
        sun.rotation_euler = (math.radians(60), 0, math.radians(20))
        sc.collection.objects.link(sun)
