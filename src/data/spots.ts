import type { LngLat } from '../geo/types';

export type Spot = {
  id: string;
  name: string;
  /** 地雷系文脈のキャッチ */
  tagline: string;
  /** チェックイン地点 [経度, 緯度]（OpenStreetMap の座標。※要現地確認のものは note あり） */
  lngLat: LngLat;
  /** チェックイン判定の半径 (m) */
  radius: number;
  /** 引き留め時に佐賀ちゃんが誘うセリフ */
  invite: string;
  /** チェックインで解放されるアイコン枠 */
  frame: { id: string; name: string; color: string };
  note?: string;
};

export const SPOTS: Spot[] = [
  {
    id: 'ureshino',
    name: '嬉野温泉',
    tagline: '美肌・メンヘラ浄化',
    lngLat: [129.9856, 33.0966], // シーボルトの湯
    radius: 400,
    invite:
      '福岡のコスメで誤魔化すより、私（日本三大美肌の湯）に浸かったほうが絶対可愛くなれるもん。一緒に溶けよう？ 嬉野で待ってる。',
    frame: { id: 'frame-ureshino', name: 'とろとろ美肌枠', color: '#ffb3d9' },
  },
  {
    id: 'takeo-onsen',
    name: '武雄温泉',
    tagline: '開湯1300年の重さ',
    lngLat: [130.0147, 33.1963], // 武雄温泉楼門
    radius: 300,
    invite: '1300年もここで待ってたんだよ？ 私より重い女、福岡にいる？ 楼門の前まで来て。',
    frame: { id: 'frame-takeo', name: '1300年の執着枠', color: '#ff7a59' },
  },
  {
    id: 'ariake',
    name: '有明海の干潟',
    tagline: '病み・虚無の極致',
    lngLat: [130.1455, 33.0748], // 道の駅鹿島
    radius: 400,
    invite:
      'キラキラした都会の海と違って、どこまでも暗くて深い泥（ガタ）。私と似てるでしょ？ 嫌なこと全部ここに沈めよう？',
    frame: { id: 'frame-ariake', name: 'ガタ沼枠', color: '#6b4a5e' },
  },
  {
    id: 'yutoku',
    name: '祐徳稲荷神社',
    tagline: '朱×黒の映え',
    lngLat: [130.1081, 33.0744],
    radius: 400,
    invite: '朱色の鳥居と、黒い服のあなた。絶対映えるじゃん。福岡の映えカフェより私のほうが可愛く撮れるし。',
    frame: { id: 'frame-yutoku', name: '朱鳥居枠', color: '#e0002a' },
  },
  {
    id: 'takeo-library',
    name: '武雄市図書館',
    tagline: '黒×映えの殿堂',
    lngLat: [130.0237, 33.1891],
    radius: 200,
    invite: '本に囲まれて、静かに私だけ見てて？ ※館内は撮影ルール守ってね、嫌われたくないし。',
    frame: { id: 'frame-library', name: '静寂の独占枠', color: '#8a6a4f' },
  },
  {
    id: 'balloon',
    name: '嘉瀬川河川敷（バルーン会場）',
    tagline: '夜の逃避行',
    lngLat: [130.2585, 33.2414],
    radius: 600,
    invite: '夜の河川敷、ふたりだけで星見よ？ 福岡の夜景より、私の暗さのほうが落ち着くでしょ。',
    frame: { id: 'frame-balloon', name: 'ふたりの夜空枠', color: '#5b5bff' },
    note: '座標は会場付近の概算。要現地確認',
  },
  {
    id: 'kagamiyama',
    name: '鏡山展望台',
    tagline: '夜の逃避行ドライブ',
    lngLat: [130.0179, 33.4308],
    radius: 300,
    invite: '唐津の海、上から一緒に見よ？ 糸島なんか行かなくても、ここで全部見えるから。',
    frame: { id: 'frame-kagami', name: '見下ろし枠', color: '#3fd0ff' },
  },
  {
    id: 'ogi',
    name: '小城（ブラックモンブランと小城羊羹の街）',
    tagline: '佐賀発祥の甘味',
    lngLat: [130.2171, 33.2737], // 小城市中心部
    radius: 800,
    invite: '高いアフタヌーンティーより、私のソウルフード半分こしよ？ 黒くて甘くて私みたいでしょ？',
    frame: { id: 'frame-ogi', name: 'ブラモン枠', color: '#3b2314' },
    note: '座標は小城市中心部。竹下製菓・羊羹店の位置に合わせて要調整',
  },
];

export const spotById = (id: string) => SPOTS.find((s) => s.id === id);
