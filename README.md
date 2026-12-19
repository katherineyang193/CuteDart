# Cute Dart V1.2 · Combo 狂熱版

[開啟遊戲](https://katherineyang193.github.io/CuteDart/)

## 如何投鏢

- **經典飛鏢**　選擇 301、501 或練習。按住靶面，將準心拖到想瞄準的位置後放開。每回合最多三鏢，也可以提早結束回合。
- **體感飛鏢**　開啟相機，拖動或縮放靶面，再按「開始體感投鏢」。在投擲區內張開手掌，等倒數後出現 THROW 再投。投完放下手，下一鏢再張開。
- **多人對戰**　選 2～4 人和 301／501。依序選角，點已選座位可以重選。分數板的亮色框和箭頭標示投擲者。剩餘分數最低者戴皇冠，平手時不顯示皇冠。

練習模式累加得分。301／501 必須剛好扣到 0，剩 1 分或低於 0 會 BUST。經典模式只有該鏢計 0，多人模式回復該回合起始分數並換人。

## Combo

連續有效得分就累積個人連擊，跨回合、輪替、暫停體感後繼續都保留。MISS、BUST 會中斷該玩家的連擊。未採計的手勢不影響連擊。重開、離開或另選模式會開始新紀錄，首頁保留本機最長連擊。

| 連擊 | 稱號 | 卡皮反應 |
| --- | --- | --- |
| 2 | NICE COMBO! | 拍手 |
| 3 | SUPER COMBO! | 扭扭舞 |
| 4 | ON FIRE! | 火焰小跳 |
| 5 | MEGA COMBO! | 彩色光環舞 |
| 6 以上 | UNSTOPPABLE! | 特別慶祝舞，數字繼續累加 |

Combo 只改變演出。20、20、60 仍為 100 分。紅心和連擊同時觸發時，連擊表顯示稱號，卡皮優先跳紅心舞。對戰結算保留雙方剩餘分數、最高單回合與最長連擊。首頁可切換音效、低動效，並自動跟隨系統的減少動態設定。

## 開發與驗收

HTML、CSS、JavaScript 直接由 GitHub Pages 提供服務，無前端建置步驟。相機需要 HTTPS 或 localhost 與使用者授權，手勢辨識沿用原本的遠端 MediaPipe 套件與模型。

- `game.js`、`gesture.js`、`round-ui.js` 與原始角色素材沿用 V1.1.1。
- `multiplayer.js` 將目前座位、分數與回合事件提供給演出層。計分、BUST、換人鎖定仍由原引擎負責。
- `presentation/config.js` 集中調整級距、粒子、時間及追分提示。更新資源時同步修改 `index.html` 的版本參數。
- `presentation/combo.js` 只讀取已採計的結果，分別處理連擊、領先差、逆轉與演出優先順序。可在沒有 DOM 的環境測試。
- `presentation/bridge.js` 管理遊戲生命週期，`arena.js`、`controllers.js`、`menu.js` 負責畫面及互動。

使用 Node.js 22 以上，在專案目錄執行以下指令。npm 套件只供測試。

```sh
npm install
npm test
npx playwright install chromium
npm run test:browser
```

也可用環境變數 `CHROME_BIN` 指定現有的 Chromium 執行檔。瀏覽器測試使用本機靜態伺服器，實際拖曳、切換全螢幕並量測版面。測試攔截遠端辨識套件，直接由遊戲的手勢投鏢入口送入座標。

實機驗收需另用桌面 Chrome 與 Android Chrome，檢查相機授權及切換、手掌遠近提示、準備倒數、出手反應、長時間對戰流暢度、手機旋轉與外放音量。
