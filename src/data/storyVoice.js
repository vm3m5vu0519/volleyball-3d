// 每個人自己的講法（2026-12-26，暫時版）：玩家換了隊友時，大賽劇情改用這裡的台詞組成（model/storyCast.js 的 storyAlt），不會把別人的台詞換個名字就拿來講。每個人的 17 句寫在 data/chars/<代號>.js 的 voice。
// 照這個順序：catch 開門抓人、club 說廢社、ask 問會不會打、ok 聽到玩家的選擇、hello 自我介紹、goal 說目標、pre 講對手、tip 講對策、go 上場前、
//   win／win2 贏了、lose 輸了、again 再來一次、join 歡迎新人、champ 全國冠軍、fest 慶功宴、end 尾聲。可以用 {王牌} {特質說明} {對策}
import { mapId } from './chars/index.js';

export const VOICE_KEY=['catch','club','ask','ok','hello','goal','pre','tip','go','win','win2','lose','again','join','champ','fest','end'];
export const STORY_VOICE=mapId('voice');
