# SAGA-LOCK（サガロック）

〜逃がさない。佐賀から、私から。〜

佐賀県を擬人化した地雷系女子「佐賀ちゃん」が、あなたの位置情報をずっと見ています。
福岡の県境に近づくと病み、越えると激怒し、佐賀の「思い出の場所」で思い出を作る（チェックインする）とデレます。

- Expo（React Native + TypeScript）のネイティブアプリ
- アプリを閉じていても、バックグラウンドで位置を取得して県境を判定し、ローカル通知を出す
- サーバーなし・LLM の実行時呼び出しなし（セリフは事前生成の `src/data/lines.json`）

## 動かし方（iPhone 実機）

必要なもの：Mac、Xcode、iPhone（USB 接続）、Apple ID

```sh
npm install
npx expo run:ios --device   # 接続した iPhone を選ぶ
```

- 初回は Xcode で `ios/SAGALOCK.xcworkspace` を開き、Signing & Capabilities の Team に自分の Apple ID を設定する（無料署名だと 7 日で失効するので、発表直前に入れ直す）
- iPhone 側で「設定 > 一般 > VPNとデバイス管理」から開発元を信頼する
- 起動したら「佐賀ちゃんと付き合う」→ 位置情報は **「常に許可」**、通知も許可する
- `ios/` は `npx expo prebuild` で生成されるフォルダなので git には入れていない

シミュレーターで動かす場合は `npx expo run:ios`。

> **Xcode 26.3 向けのパッチについて**：`expo-modules-jsi`（Expo 本体の部品）が Xcode 26.3 で
> `sending 'slot' risks causing data races` というエラーになりビルドできないため、
> `patches/expo-modules-jsi+58.0.23.patch` で1か所だけ修正している（`npm install` 時に `patch-package` が自動で当てる）。
> Expo 側で直ったら、パッチファイルを消してよい。

## デモのやり方

### A. アプリ内の GPS シフター（基本）

1. 左上の **「SAGA-LOCK」ロゴを長押し**すると GPS シフターが開く
2. ルートを選んで再生する
   - 佐賀駅 → 鳥栖 → 基山 → 福岡県（浮気ルート、約14秒）：県境に近づくと病み、越えると激怒
   - 福岡県 → 鳥栖 → 佐賀 → 小城（反省ルート、約15秒）：帰り道は拗ね、小城に着いたら「思い出を作る」ボタン → 許してもらえてデレ
3. シフターが ON の間は、地図をタップした場所へワープできる
4. ルート再生は、何も起きない区間（県境から3.5km以上・思い出の場所から1.2km以上離れた佐賀県内）を最大8倍速で飛ばし、県境の前後と思い出の場所の手前は通常の速さで見せる（`src/location/pacing.ts`）

### B. 閉じている間の通知を見せる（Xcode の位置シミュレーション）

1. iPhone を Mac につなぎ、Xcode からアプリを実行する
2. アプリをホームに戻す（**スワイプで終了しない**。終了するとバックグラウンド取得が止まる）
3. Xcode の Debug > Simulate Location から `gpx/escape-tosu.gpx` を選ぶ
4. 県境に近づくと「県境に近づいてない？」、越えると「【緊急】浮気検知」の通知が届く

GPS シフターの ON/OFF に注意：シフターが ON だと実際の GPS（Xcode のシミュレーションを含む）は無視される。

## ファイル構成

| パス | 内容 |
| --- | --- |
| `src/logic/engine.ts` | 位置 → 判定 → 表情・セリフ・通知・効果音。チェックインと返事の処理 |
| `src/logic/tiers.ts` / `affection.ts` | 依存度の段階（性格）と、増減・毎日の自然減少 |
| `src/logic/reminders.ts` | 時間で起きる通知（放置 3/8/24 時間・毎日 0 時）と、放置後に開いたときのセリフ |
| `src/geo/judge.ts` | 県境判定（福岡県内なら激怒、県境 3km 以内なら病み） |
| `src/location/tracking.ts` | バックグラウンド位置取得タスク（expo-location + expo-task-manager） |
| `src/location/shifter.ts` | GPS シフター（ワープ・ルート再生） |
| `src/data/lines.json` | セリフ（ステート × 時間帯、チェックイン、返事の選択肢、通知文、浮気回数、放置、0時） |
| `src/data/spots.ts` | 思い出の場所 8 か所（座標・半径・誘いのセリフ・限定アイコン枠） |
| `src/data/routes.json` | デモ用ルート（シフターと GPX の両方で使う） |
| `src/data/geo/*.json` | 佐賀県・福岡県の県境ポリゴン |
| `src/data/map-style.json` | 黒×ピンクの地図スタイル |
| `src/components/` | 画面部品（地図、佐賀ちゃん、警告演出、シフター、アイコン枠一覧、思い出アルバム） |
| `gpx/` | Xcode の位置シミュレーション用ルート |
| `scripts/` | 上記データの生成スクリプト |

## よくいじるところ

- **セリフを足す**：`src/data/lines.json` に追記する。`{spot}` は近くの思い出の場所名、`{km}` は県境までの距離に置き換わる
- **立ち絵を入れる**：`assets/saga-chan/normal.png` などを置き、`src/components/SagaChan.tsx` の `FACE_IMAGES` に登録する（未登録の表情は顔文字で表示）
- **効果音を差し替える**：`assets/sounds/alarm.wav`・`yami.wav`・`dere.wav` を置き換える（今は `scripts/gen-sounds.mjs` で作った仮の音）
- **病みになる距離・デレの長さ**：依存度の段階ごとに `src/logic/tiers.ts` の `TIERS` で決める（情緒不安定 5km / 通常運転 3km / 重愛 2km）。`src/geo/judge.ts` の `NEAR_BORDER_KM` は初期値
- **依存度の増減**：チェックイン・引き留め成功・浮気は `src/logic/engine.ts`、毎日の自然減少は `src/logic/affection.ts` の先頭の定数
- **段階ごとのセリフ**：`lines.json` の `tierLines`（low / high）。段階が変わったときの一言は `tierChange`
- **ルートを変えたら**：`node scripts/build-gpx.mjs` で GPX を作り直す
- **地図の配色を変えたら**：`node scripts/build-map-style.mjs` を実行する

## データの出典

- 県境：国土交通省「国土数値情報（行政区域データ）」（令和7年）を加工して作成
- 地図：© OpenStreetMap contributors / OpenFreeMap / OpenMapTiles
- 思い出の場所の座標：OpenStreetMap（一部は概算。`spots.ts` の `note` を参照）
