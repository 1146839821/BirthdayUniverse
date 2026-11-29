import type { Photo } from './ContentConfig';

const captions = [
  '月光的来处', '星河与潮汐', '玫瑰色的山脊', '长夜里的微光', '看向远方',
  '银河转身时', '紫色的浪', '一弯新月', '夜风经过群山', '远方的海',
  '黎明之前', '星落沙丘', '山峦的回声', '月亮的另一侧', '暮色如信',
  '天幕慢慢亮起', '潮声很轻', '光沿沙丘落下', '雾中的星', '星海中的剪影',
];
export const demoPhotos: Photo[] = /* @__PURE__ */ captions.map((caption, i) => {
  const number = i === captions.length - 1 ? 'portrait' : String(i + 1).padStart(2, '0');
  return {
    id: `demo-${number}`, src: `demo/photos/${number}.jpg`, detail: `demo/photos/${number}-detail.jpg`,
    date: null, caption, alt: `演示相片，${caption}`, focus: { x: .5, y: .45 },
  };
});
