// 這場比賽的模式設定 MATCH：模式（自由／關卡／訓練／連線）、關卡、雙方難度與加成

// 難度只套在對手：MATCH.diff[隊伍]；自己隊友固定「普通」（關卡模式／對手強度設定會改 MATCH）
export let MATCH={mode:'free',stage:0,diff:['normal','normal'],bonus:[0,0],teamSize:4}; // teamSize：4 人制或 6 人制（訓練固定 4 人）
