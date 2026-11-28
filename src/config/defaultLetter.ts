import type { ContentConfig } from './ContentConfig';

export function letterParagraphs(content: ContentConfig) {
  if (content.letter.paragraphs.length) return content.letter.paragraphs;
  return [
    `${content.recipientName}，生日快乐。`,
    '很遗憾，今年你的生日，我没能准时出现在你身边，没能亲口对你说生日快乐，也没能陪你一起吹蜡烛、吃蛋糕。',
    '所以，我偷偷为你做了这个只属于你的小小世界。',
    '这里的每一张照片，都是我们一起走过的时光。这里的每一颗星星，都藏着我对你的想念。',
    '你的生日礼物，我已经悄悄准备好了。不过现在还不能告诉你是什么，等我回家，再亲手交给你。',
    content.returnMessage,
    '希望新的一岁，你可以继续做那个开心、可爱、偶尔有一点小脾气的自己。',
    '愿你岁岁欢愉，万事胜意。',
    '生日快乐，我的宝贝。',
    '我爱你，不止今天。',
  ];
}
