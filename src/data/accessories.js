// 服飾與配件清單


// 內建配件全部用程式做（不需要外部檔案）：角色建立時量這個模型的四肢粗細、頭圍、背的位置，配件照尺寸做好掛在骨頭上，跟著動作動。
// 另外可以匯入自己的 GLB 配件，選要掛在哪根骨頭、調位置／角度／大小。設定依角色分開存。
// 2026-12-02 使用者：「先把飾品這個設定拿掉」→ 整個功能先關掉：角色身上不掛配件（護膝、護腕、頭帶…），外觀頁的「服飾與配件」那一段不顯示。
//   程式和每個人存過的設定都留著，改回 true 就恢復。
export const ACC_ON=false;
export const ACC_ITEMS={knee:{n:'護膝',c:'#f2f2f0'},calf:{n:'小腿袖套',c:'#20222b'},wrist:{n:'護腕',c:'#ffffff'},sleeve:{n:'前臂袖套',c:'#20222b'},
  band:{n:'頭帶',c:'#e8414b'},bow:{n:'蝴蝶結',c:'#ff7aa8'},cap:{n:'運動帽',c:'#27344d'},bib:{n:'背號布',c:'team'}};
export const ACC_DEF={'b-shino':{knee:1,wrist:1,band:1},'b-girl':{knee:1,bow:1},'b-hair':{knee:1,calf:1,wrist:1},'b-vivi':{knee:1,sleeve:1},
  'b-shibu':{knee:1,band:1},'b-twist':{knee:1,wrist:1},'b-fumi':{knee:1,bow:1},'b-vic':{knee:1,calf:1}};
export const ACC_BONES={Head:'頭',Neck:'脖子',Spine:'胸背',Hips:'腰',LeftHand:'左手',RightHand:'右手',LeftForeArm:'左前臂',RightForeArm:'右前臂',LeftLeg:'左小腿',RightLeg:'右小腿',LeftFoot:'左腳',RightFoot:'右腳'};
