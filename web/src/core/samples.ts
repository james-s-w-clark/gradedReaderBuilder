export interface SampleBook {
  id: string;
  label: string;
  title: string;
  author: string;
  subtitle: string;
  vocab: string;
  names: string;
  patterns: string;
  exercises: string;
  story: string;
}

export const SAMPLES: SampleBook[] = [
  {
    id: "mandarin-cafe",
    label: "Mandarin HSK 3→4: 雨天的咖啡馆 (Rainy-Day Café)",
    title: "雨天的咖啡馆",
    author: "Tim Budong",
    subtitle: "Mandarin Graded Reader · HSK 3→4",
    vocab: [
      "干脆|gan1cui4|might as well; simply",
      "难怪|nan2guai4|no wonder",
      "挤|ji3|crowded",
      "熟悉|shu2xi1|familiar",
      "习惯|xi2guan4|be used to; habit",
      "决定|jue2ding4|to decide",
      "软件|ruan3jian4|software",
      "可惜|ke3xi1|a pity; unfortunate",
      "顺便|shun4bian4|conveniently; while you're at it",
      "放松|fang4song1|to relax",
    ].join("\n"),
    names: [
      "林明|Lin2 Ming2|A software engineer learning to slow down",
      "小安|Xiao3 An1|Owner of the corner café",
    ].join("\n"),
    patterns: [
      "干脆 + V | gan1cui4 + V | might as well simply [do X]",
      "难怪 + 句子 | nan2guai4 | no wonder [that happened]",
      "虽然……但是…… | sui1ran2... dan4shi4... | although..., still...",
    ].join("\n"),
    exercises: `Chapter 1 Review
- Comprehension: 林明本来打算去哪里？他为什么改变了计划？
- Cloze: 外面雨这么大，________今天咖啡馆里这么________。(难怪 / 挤 / 熟悉)
- Speak / Write: 下雨的时候，你喜欢在家还是去咖啡馆放松？为什么？

Chapter 2 Review
- Comprehension: 林明正在写什么样的软件？小安觉得这个想法怎么样？
- Cloze: 小安端着热拿铁走过来，________问林明最近在忙什么。(顺便 / 可惜)
- Speak / Write: 你觉得用纸质书学中文和用手机学中文有什么不一样？`,
    story: `第一章：突然下起雨来

星期六下午，伦敦的天空突然暗了下来。林明本来打算去公园散步，可是刚走到地铁口，外面就下起了大雨。他看了看手机，决定干脆走进街角那家安静的咖啡馆。

推开门的时候，咖啡馆里非常温暖，空气中全是咖啡和烤面包的香味。柜台后面站着小安。她笑着问：“外面雨这么大，难怪今天店里这么挤。”

林明找了一个靠窗的位置坐下。虽然他不太习惯伦敦的天气，但是他很喜欢雨天看书的感觉。他从包里拿出一本中文故事书，准备放松一下。

第二章：老朋友与新软件

没过多久，小安端着一杯热拿铁走过来，顺便问林明最近在忙什么。林明说自己正在写一个开源软件，可以帮助学中文的人把生词变成打印出来的故事书。

“听起来挺不错的！”小安说，“以前我学英文的时候，总是要不停查词典，真可惜。如果每页下面都有生词表，读书肯定会轻松很多。”

林明点点头，看着窗外的雨滴。桌上的故事书变得越来越熟悉，他觉得今天这个雨天一点儿也不可惜——反而正好适合安静地读完一章，顺便测试一下自己新写的软件。`,
  },
  {
    id: "classic-2019",
    label: "Classic 2019 Intro (Bilingual Demo)",
    title: "Graded Reader Builder: An Introduction",
    author: "James Clark",
    subtitle: "Original 2019 Demo Story",
    vocab: [
      "一下|yi1xia4|for a short while",
      "但是|dan4shi4|but",
      "吃|chi1|eat",
      "软件|ruan3jian4|software",
    ].join("\n"),
    names: "詹姆斯|Zhan1mu3si1|James, the main character's father",
    patterns: "",
    exercises: "",
    story: `Chapter 1: Making language reading rewarding and fun

What is a graded reader, and why does it work? The idea is that you already know about 98% of the words on the page, while the remaining 2% appear cleanly in the page footer so you never have to stop and reach for a dictionary.

Here is an example: 我想看一下，但是我还在吃我的三明治！我吃晚饭的时候，我爸爸（詹姆斯）不让我出去厨房。这次真的是可惜的，因为我从来想看烟花。

Another helpful feature is that Graded Reader Builder annotates which page a word first appeared on, so when you see 软件 again later in the story, its superscript points right back to where it was first defined.

Now let's test recurring vocabulary: 我想试试检查我刚写的软件！`,
  },
];
