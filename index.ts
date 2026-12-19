import { registerRootComponent } from 'expo';

// バックグラウンドの位置情報タスクは、アプリ本体より先にグローバルスコープで定義する
import './src/location/tracking';

import App from './App';

registerRootComponent(App);
