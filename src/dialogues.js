// 《雾港来信》对话脚本。
// 每个对话是一个 beat 数组：
//   { who, text }                     —— 说一句话（text 可为 (game)=>string）
//   { choice: [{ label, cond?, actions?, next? }] } —— 选项
//   { act: [...], next? }             —— 自动执行动作后跳转
// next 可以是对话 id，或 'end' 结束。

const say = (who, text) => ({ who, text });

// 常用条件
const Q = (id, step) => (g) => g.questStep(id) === step;
const has = (id, n = 1) => (g) => g.countItem(id) >= n;
const flag = (k, v = 1) => (g) => g.flags[k] === v;
const chapterAtLeast = (n) => (g) => g.chapter >= n;

export const DIALOGUES = {
  // ================= 艾琳 =================
  erin_intro: [
    say('艾琳', '你醒得比雾早。邮局的钟还没响，灯是我点的。'),
    say('艾琳', '雾港的邮差只剩我一个，而我已经三个月没走出这条街了。桌上有封信，没有寄件人，收信人一栏只写着「雾港」。'),
    say('艾琳', '邮路断了三十年了。可这封信……今天早上自己出现在柜台上的。'),
    {
      choice: [
        { label: '我接。信总得有人送。', actions: ['give:letter', 'give:address', 'quest:start:q1_letter', 'flag:accepted=1'], next: 'erin_accept' },
        { label: '先说说这封信的来历。', next: 'erin_ask' },
      ],
    },
  ],
  erin_ask: [
    say('艾琳', '三十年前，灯塔守望沈砚在沉船那晚失踪。第二天，全城的地址都被改过一次，旧城的名字从地图上消失了。'),
    say('艾琳', '这封信的邮戳，就是那一年的。字迹……和沈砚留在邮局登记簿上的一模一样。'),
    {
      choice: [
        { label: '我接。', actions: ['give:letter', 'give:address', 'quest:start:q1_letter', 'flag:accepted=1'], next: 'erin_accept' },
        { label: '我再想想。', next: 'erin_later' },
      ],
    },
  ],
  erin_accept: [
    say('艾琳', '好。邮戳在后院信箱里，钥匙在门后的钉子上。后院最近不太平，带上这个。'),
    { act: ['give:bread:2', 'flag:yard_key=1'], next: 'erin_tips' },
  ],
  erin_tips: [
    say('艾琳', '记住三件事：信不离身；打不过就跑；菜单里的存档，是给未来的自己写信。'),
    say('艾琳', '还有，别在雾里回头。'),
    { act: ['end'] },
  ],
  erin_later: [
    say('艾琳', '嗯。雾季里，想清楚再动身也不是坏事。'),
    say('艾琳', '信我先收在柜台下。想好了，再来找我。'),
    { act: ['end'] },
  ],
  erin_menu: [
    say('艾琳', '补给柜还开着。要买什么，或者只是想坐一会儿？'),
    {
      choice: [
        { label: '看看补给柜。', actions: ['shop:supply'] },
        { label: '聊几句。', next: 'erin_chat' },
        { label: '没事，我走了。', next: 'end' },
      ],
    },
  ],
  erin_chat: [
    say('艾琳', '你问邮局为什么只剩我一个人？雾季开始那年，邮差一个接一个调走，后来连调令都不来了。'),
    say('艾琳', '我把每封退信都留了下来，按年份摞在阁楼。最上面那封，是沈砚的。'),
    { act: ['end'] },
  ],
  erin_letterchoice: [
    say('艾琳', '邮戳拿到了？……那封信，你打算拆吗？'),
    say('艾琳', '收信人写的是「雾港」，可雾港没有这个地址。也许它本来就不是写给某一个人的。'),
    {
      choice: [
        { label: '拆开看看。', actions: ['flag:opened_letter=1', 'flag:letter_read=1'], next: 'erin_opened' },
        { label: '不拆。信是别人的。', actions: ['flag:opened_letter=0'], next: 'erin_notopen' },
      ],
    },
  ],
  erin_opened: [
    say('艾琳', '……「若有一天雾散，请把名字还给他们。」只有这一句。'),
    say('艾琳', '下面是一长串名字，密密麻麻，从纸的这头写到那头。第一个是沈砚，最后一个是空白。'),
    say('艾琳', '地址在信封背面：码头，老陶。你该去码头了。'),
    { act: ['end'] },
  ],
  erin_notopen: [
    say('艾琳', '也好。有些信，拆开的人得替所有人记得。'),
    say('艾琳', '信封背面有个地址：码头，老陶。他认得沈砚的字。'),
    { act: ['end'] },
  ],
  erin_after: [
    say('艾琳', '你回来啦。雾有没有变薄一点？'),
    { act: ['end'] },
  ],
  erin_ch2: [
    say('艾琳', '你身上有旧城的味道。钟楼那边……真的还有人守着？'),
    say('艾琳', '如果有一天你在雾里听见自己的声音，别答应它。'),
    { act: ['end'] },
  ],
  erin_ch3: [
    say('艾琳', '海关的人昨夜来邮局翻过登记簿。他们连三十年前的退信都拿走了。'),
    say('艾琳', '你寄出去的那封，还在你身上吗？'),
    { act: ['end'] },
  ],
  erin_ch4: [
    say('艾琳', '灯塔昨晚亮了一下，又灭了。全城的人都看见了，可没有人说。'),
    say('艾琳', '最后一班了。去吧，我在柜台这儿等你的回信。'),
    { act: ['end'] },
  ],

  // ================= 老陶（码头） =================
  laotao_wait: [
    say('老陶', '生面孔。雾季里还来码头的，不是找货，就是找死人。'),
    say('老陶', '你是邮局的？那封信……真的送来了。'),
    { act: ['end'] },
  ],
  laotao_letter: [
    say('老陶', '给我看看。……是沈砚的字。三十年了，他写「港」字还是少最后一点。'),
    say('老陶', '九月十七那晚，他把一袋信交给我，说「明天再发」。第二天，旧城就不见了，他也不见了。'),
    say('老陶', '仓库里有个东西一直在等这封信。披着邮包，脸像泡过水的邮票。你要去，就先把自己准备好。'),
    {
      choice: [
        { label: '我会把信送到。', actions: ['quest:done:q1_letter', 'quest:start:q2_fogpost', 'give:ration:1', 'flag:q2_started=1'], next: 'laotao_warehouse' },
        { label: '仓库里是什么？', next: 'laotao_warn' },
      ],
    },
  ],
  laotao_warn: [
    say('老陶', '是你自己。或者说，是三十年前那个没能把信送出去的你。'),
    say('老陶', '它不会让你过去。它等这封信，等了太久。'),
    {
      choice: [
        { label: '我去仓库。', actions: ['quest:done:q1_letter', 'quest:start:q2_fogpost', 'give:ration:1', 'flag:q2_started=1'], next: 'laotao_warehouse' },
      ],
    },
  ],
  laotao_warehouse: [
    say('老陶', '仓库钥匙在门边挂着。进去之后，别把信拿出来，除非它先开口。'),
    { act: ['end'] },
  ],
  laotao_bossDone: [
    say('老陶', '你身上有旧邮票的味道。看来你见过它了。'),
    say('老陶', '那张旧邮票，是沈砚给自己的退信。他没能把信送出去，就把自己的名字贴在上面，投进了海里。'),
    say('老陶', '旧城的路，雾季末尾会开一次。你要去，就趁现在。钟楼的修表匠认得剩下的地址。'),
    { act: ['quest:done:q2_fogpost', 'give:charm:1', 'chapter:2', 'flag:chapter2=1', 'save:auto', 'end'] },
  ],
  laotao_q3: [
    say('老陶', '这面包……是阿婆烤的。她今天没来？'),
    say('老陶', '她腿不好。你替她跑这一趟，我记着。'),
    { act: ['quest:advance:q3_breakfast', 'take:bread:1', 'end'] },
  ],
  laotao_ch2: [
    say('老陶', '旧城的路开了。钟楼修表匠姓周，他那儿有全城最后一本地址簿。'),
    say('老陶', '替我看看钟楼。钟停那天，我听见它敲了十七下。'),
    { act: ['end'] },
  ],
  laotao_ch3: [
    say('老陶', '海关的人来找过我。他们问沈砚，也问那袋信。我说我忘了。'),
    say('老陶', '我确实忘了。忘得只剩一个名字。'),
    { act: ['end'] },
  ],
  laotao_ch4: [
    say('老陶', '船我修好了。雾大，别回头。'),
    say('老陶', '灯塔守姓沈，是沈砚的弟弟。他等这一天，等得比我还久。'),
    { act: ['end'] },
  ],

  // ================= 报童 =================
  paperboy_quest: [
    say('报童', '买报吗？今天的头条是「雾季第三十天，港口无船」。昨天也是这个。'),
    say('报童', '喂，你是邮差吧？我的邮包被两团泥拖进后院了。里面是别人的信，丢了要挨打的。'),
    {
      choice: [
        { label: '我去看看。', actions: ['quest:start:q4_lostparcel', 'flag:q4_started=1'], next: 'paperboy_thanks' },
        { label: '雾泥？', next: 'paperboy_mud' },
      ],
    },
  ],
  paperboy_mud: [
    say('报童', '就是那种湿漉漉的、会从排水口挤出来的东西。它们喜欢纸，尤其是写过字的纸。'),
    { act: ['quest:start:q4_lostparcel', 'flag:q4_started=1', 'end'] },
  ],
  paperboy_thanks: [
    say('报童', '在后院靠墙那块。小心，它们不止两团。'),
    { act: ['end'] },
  ],
  paperboy_done: [
    say('报童', '邮包回来了！里面的信一封没少。你比我见过的邮差都靠谱。'),
    say('报童', '这个给你。捡海玻璃的时候多捡的，听说能换药水。'),
    { act: ['quest:done:q4_lostparcel', 'give:mint:2', 'end'] },
  ],
  paperboy_chat: [
    say('报童', '我每天数码头的灯。昨晚亮着的有十七盏，比前天多一盏。'),
    say('报童', '我阿爸说，灯亮着，就说明还有人没回家。'),
    { act: ['end'] },
  ],

  // ================= 阿婆 =================
  apo_quest: [
    say('阿婆', '小伙子，去码头吗？我这篮子早餐，要送给我家老头子。'),
    say('阿婆', '他腿脚不好，脾气更不好。你替我送过去，面包钱我出。'),
    {
      choice: [
        { label: '我正好顺路。', actions: ['quest:start:q3_breakfast', 'flag:q3_started=1'], next: 'apo_tip' },
        { label: '码头现在不太平。', next: 'apo_insist' },
      ],
    },
  ],
  apo_insist: [
    say('阿婆', '雾季天天不太平。可他每天都要吃热的。'),
    { act: ['quest:start:q3_breakfast', 'flag:q3_started=1', 'end'] },
  ],
  apo_tip: [
    say('阿婆', '面包要买邮局隔壁那家的，别买市场的，掺木屑。'),
    { act: ['end'] },
  ],
  apo_done: [
    say('阿婆', '他吃了？……那就好。他有没有说什么？'),
    say('阿婆', '没有啊。也对，他一辈子不会说软话。'),
    { act: ['quest:done:q3_breakfast', 'give:tea:2', 'end'] },
  ],
  apo_q8: [
    say('阿婆', '旧城街有口回声井。你对着它说话，雾会还给你。'),
    say('阿婆', '只是还回来的，不一定是你的声音。我年轻时听过一次，是我死去姐姐的声音。'),
    { act: ['quest:start:q8_echo', 'flag:q8_started=1', 'end'] },
  ],
  apo_echoDone: [
    say('阿婆', '你听到了？……记住那个名字。回声里的名字，都是还没被送走的。'),
    { act: ['quest:done:q8_echo', 'end'] },
  ],
  apo_ch2: [
    say('阿婆', '旧城的房租又涨了。房东说，等雾散了就修屋顶。'),
    say('阿婆', '雾散？我嫁到这条街四十年，没见过雾散。'),
    { act: ['end'] },
  ],
  apo_q15: [
    say('阿婆', '这只邮包……是我儿子的。那年他说去南边，让我别等。'),
    say('阿婆', '三十年了。你替我把它带回来了。'),
    { act: ['quest:done:q15_wreckparcel', 'flag:q15_done=1', 'end'] },
  ],
  apo_ch4: [
    say('阿婆', '我梦见旧城从水里浮上来了。屋顶上全是海草，像过了一个很长的冬天。'),
    say('阿婆', '你要是见到沈砚，替我问他一句：那年我托他带的信，送到了没有。'),
    { act: ['end'] },
  ],

  // ================= 修表匠 =================
  watchmaker_q5: [
    { act: ['quest:start:q5_address', 'flag:q5_started=1'] },
    say('修表匠', '钟停了三十年，全城的表也跟着停。你信吗？'),
    say('修表匠', '地址簿上剩下的名字不多了。钟楼的齿轮里卡着一个，要去取，得先让钟楼开门。'),
    {
      choice: [
        { label: '怎么开门？', next: 'watchmaker_open' },
        { label: '齿轮里有什么？', next: 'watchmaker_gear' },
      ],
    },
  ],
  watchmaker_gear: [
    say('修表匠', '一个日期。九月十七。还有一个名字，被刻在齿轮背面。'),
    { act: ['end'] },
  ],
  watchmaker_open: [
    say('修表匠', '钟楼的门认钥匙，也认人。你身上有邮局的气味，它会开。'),
    say('修表匠', '进去之后，别让守夜人看见你手里的信。'),
    { act: ['quest:start:q5_address', 'flag:q5_started=1', 'end'] },
  ],
  watchmaker_q6: [
    say('修表匠', '齿轮拿到了？……好。钟楼肯把齿轮交出来，说明它也想走了。'),
    say('修表匠', '守夜人不肯。他说钟一走，旧城就真的没了。'),
    say('修表匠', '去吧。让钟走起来，或者让守夜人告诉你为什么不能走。'),
    { act: ['quest:done:q5_address', 'quest:start:q6_clock', 'flag:q6_started=1', 'end'] },
  ],
  watchmaker_clockDone: [
    say('修表匠', '钟走了。你听——整条街的表都在走。'),
    say('修表匠', '三十年了。旧城的地址，从今天起重新算。'),
    say('修表匠', '海关那边该有动静了。去找他们，问潮汐档案。'),
    { act: ['quest:done:q6_clock', 'chapter:3', 'flag:chapter3=1', 'save:auto', 'end'] },
  ],
  watchmaker_need: [
    say('修表匠', '齿轮还在钟楼里。守夜人不会自己让开。'),
    say('修表匠', '门认你身上的邮局气味。进去，把齿轮带回来。'),
    { act: ['end'] },
  ],
  watchmaker_chat: [
    say('修表匠', '表这东西，停久了会以为自己本来就不该走。人也一样。'),
    { act: ['end'] },
  ],

  // ================= 旧货商 =================
  flea_menu: [
    say('旧货商', '旧货摊，什么都收，什么都卖。看中哪个，自己说价。'),
    {
      choice: [
        { label: '看看货。', actions: ['shop:flea'] },
        { label: '打听点事。', next: 'flea_chat' },
        { label: '走了。', next: 'end' },
      ],
    },
  ],
  flea_chat: [
    say('旧货商', '最近有人拿旧信来换钱，一沓一沓的，邮戳全是九月十七。'),
    say('旧货商', '我没收。旧信里的东西，比钱重。'),
    { act: ['end'] },
  ],

  // ================= 房东 =================
  landlord_q7: [
    say('房东', '你就是那个新来的邮差？正好，我这儿有桩事。'),
    say('房东', '有个穿邮差制服的人，挨家挨户收「旧信」，说邮局要统一销毁。收走的信，一封都没回来。'),
    say('房东', '我这儿还有一沓租客的旧信。你要能把他赶走，房租我给你免一个月。'),
    {
      choice: [
        { label: '我去会会他。', actions: ['quest:start:q7_fakepost', 'flag:q7_started=1'], next: 'landlord_tip' },
        { label: '他长什么样？', next: 'landlord_desc' },
      ],
    },
  ],
  landlord_desc: [
    say('房东', '跟你穿得差不多。就是脸……像画上去的，笑的时候不动。'),
    { act: ['quest:start:q7_fakepost', 'flag:q7_started=1', 'end'] },
  ],
  landlord_tip: [
    say('房东', '他常在钟楼下的台阶那儿晃。你小心点，他手里那根杖，敲人很响。'),
    { act: ['end'] },
  ],
  landlord_done: [
    say('房东', '走了？真走了？……好，好。这沓信你拿去吧，也许里面有你找的地址。'),
    { act: ['quest:done:q7_fakepost', 'give:ink:2', 'give:seaglass:2', 'end'] },
  ],
  landlord_chat: [
    say('房东', '这栋楼以前住满了邮差。现在只剩我和一墙没人取的信。'),
    { act: ['end'] },
  ],

  // ================= 海关员 =================
  officer_q9: [
    say('海关员', '夜间不办公。要进档案库，得有一张夜间通行证。'),
    say('海关员', '章我可以盖。但你得替我值半班——大厅里的傀儡最近不太听话。'),
    {
      choice: [
        { label: '成交。', actions: ['quest:start:q9_customs', 'quest:advance:q9_customs', 'flag:q9_started=1'], next: 'officer_tip' },
        { label: '傀儡是什么？', next: 'officer_doll' },
      ],
    },
  ],
  officer_doll: [
    say('海关员', '海关上任关长留下的东西。上弦就能动，专门抓没盖戳的信。'),
    { act: ['quest:start:q9_customs', 'flag:q9_started=1', 'end'] },
  ],
  officer_tip: [
    say('海关员', '它们在大厅两侧。打碎了就好，不用赔。'),
    { act: ['end'] },
  ],
  officer_done: [
    say('海关员', '大厅安静了。行，通行证给你。'),
    say('海关员', '档案库在楼上。别动被涂黑的卷宗，那不是我涂的。'),
    { act: ['give:pass:1', 'flag:has_pass=1', 'quest:done:q9_customs', 'end'] },
  ],
  officer_q11: [
    say('海关员', '你从地下邮道回来？那儿有个走私客，手上有一份名单。'),
    say('海关员', '把名单给我，我记你一个人情。'),
    {
      choice: [
        { label: '我问问看。', actions: ['flag:q11_asked=1', 'quest:start:q11_smuggler'], next: 'end' },
        { label: '我自己处理。', next: 'end' },
      ],
    },
  ],
  officer_q11done: [
    say('海关员', '名单……好。这些人我会一个一个查。'),
    say('海关员', '你的通行证，我给它续了期。雾季结束前，海关的门对你开着。'),
    { act: ['quest:done:q11_smuggler', 'give:gold:60', 'end'] },
  ],
  officer_chat: [
    say('海关员', '海关记的是进出，不是对错。可有些东西，根本不该进来。'),
    { act: ['end'] },
  ],

  // ================= 档案员 =================
  archivist_q10: [
    say('档案员', '你拿到通行证了。……是为了九月十七来的吧？'),
    say('档案员', '所有关于那晚的卷宗都被涂黑了。只剩一份《潮汐档案》，没人敢动。'),
    say('档案员', '它在最里面那排架子上。你要拿走它，就得先想清楚：有些真相，读完就回不去了。'),
    {
      choice: [
        { label: '我得读它。', actions: ['quest:start:q10_tidearchive', 'flag:q10_started=1'], next: 'archivist_tip' },
        { label: '为什么没人敢动？', next: 'archivist_why' },
      ],
    },
  ],
  archivist_why: [
    say('档案员', '因为档案里写着：旧城不是被雾吞掉的，是我们亲手沉下去的。'),
    { act: ['quest:start:q10_tidearchive', 'flag:q10_started=1', 'end'] },
  ],
  archivist_tip: [
    say('档案员', '深井的闸门，用这份档案可以开。井底有东西在守着它。'),
    { act: ['end'] },
  ],
  archivist_q12: [
    say('档案员', '地下邮道还留着最后一班没送出去的信。假邮差盘踞在那儿，把信当战利品。'),
    say('档案员', '你要走那条路，就顺手清一清。'),
    { act: ['quest:start:q12_mailway', 'flag:q12_started=1', 'end'] },
  ],
  archivist_done: [
    say('档案员', '潮汐档案……你读过了？'),
    say('档案员', '那口井里的东西，是旧城沉下去时留在井底的记忆。它守的不是档案，是名字。'),
    say('档案员', '去灯塔吧。只有那儿的灯，照得见三十年前的海面。'),
    { act: ['quest:done:q10_tidearchive', 'chapter:4', 'flag:chapter4=1', 'save:auto', 'end'] },
  ],
  archivist_chat: [
    say('档案员', '我在这里抄了二十年档案。抄着抄着，就分不清哪些是我写的，哪些是别人让我写的。'),
    { act: ['end'] },
  ],

  // ================= 走私客 =================
  smuggler_menu: [
    say('走私客', '黑市。只卖不问来路的东西。你也一样。'),
    {
      choice: [
        { label: '看看货。', actions: ['shop:black'] },
        { label: '有名单吗？', cond: (g) => g.flags.q11_asked === 1 && g.questStatus('q11_smuggler') !== 'done', next: 'smuggler_list' },
        { label: '走了。', next: 'end' },
      ],
    },
  ],
  smuggler_list: [
    say('走私客', '海关让你来的？名单我有。不过，我凭什么给你？'),
    say('走私客', '一枚信号弹。雾里能烧出一小块夜的那种。我要用它出海。'),
    { act: ['quest:advance:q11_smuggler', 'end'] },
  ],
  smuggler_list_take: [
    say('走私客', '……成色不错。名单拿去。告诉海关，我只卖过盐，没卖过人。'),
    { act: ['take:flare:1', 'give:gold:40', 'flag:q11_list=1', 'end'] },
  ],
  smuggler_chat: [
    say('走私客', '这城里最好卖的，是别人不要的东西。旧信、旧名字、旧债。'),
    { act: ['end'] },
  ],

  // ================= 灯塔守 =================
  keeper_q13: [
    say('灯塔守', '雾季还有人上来。你是邮局的，还是海送上来的？'),
    say('灯塔守', '我姓沈。沈砚是我哥。三十年前他出海那天，我在这座塔上点了一夜的灯。'),
    say('灯塔守', '钥匙在鲸骨牌后面。你要上去，先替我做件事：把灯点亮。灯亮之前，塔顶不许上人。'),
    {
      choice: [
        { label: '灯怎么点？', actions: ['quest:start:q13_keeper', 'quest:advance:q13_keeper', 'flag:q13_started=1'], next: 'keeper_light' },
        { label: '你哥还在吗？', next: 'keeper_brother' },
      ],
    },
  ],
  keeper_brother: [
    say('灯塔守', '不在。可每逢雾季，塔顶的灯会自己亮一下。'),
    say('灯塔守', '我不上去看。有些事，隔着海看比较好。'),
    { act: ['quest:start:q13_keeper', 'flag:q13_started=1', 'end'] },
  ],
  keeper_light: [
    say('灯塔守', '储油间有二十桶灯油，一桶没动。钥匙在鲸骨牌后面，自己去拿。'),
    say('灯塔守', '上去之后，无论看见什么，别把最后一封信丢进海里——除非你想清楚了。'),
    { act: ['give:key_lh:1', 'flag:has_key_lh=1', 'quest:done:q13_keeper', 'quest:start:q14_lastshift', 'flag:q14_started=1', 'end'] },
  ],
  keeper_q15: [
    say('灯塔守', '海蚀洞里有只三十年前的邮包，收件人是我们街上的阿婆。'),
    say('灯塔守', '她等那只邮包，等了半辈子。你要能带出来，就带出来。'),
    { act: ['quest:start:q15_wreckparcel', 'flag:q15_started=1', 'end'] },
  ],
  keeper_q16: [
    say('灯塔守', '我写过一封信给我哥，没敢寄。后来塞进了海蚀洞的岩缝。'),
    say('灯塔守', '如果你找到它……读不读，随你。'),
    { act: ['quest:start:q16_unsent', 'flag:q16_started=1', 'end'] },
  ],
  keeper_unsentDone: [
    say('灯塔守', '你读过了。……他本来就不会回来，是不是？'),
    say('灯塔守', '谢谢。三十年了，总算有人替我把信送到了。'),
    { act: ['quest:done:q16_unsent', 'flag:q16_done=1', 'give:watch_up:1', 'end'] },
  ],
  keeper_chat: [
    say('灯塔守', '灯不是给船看的。是给岸上的人看的——让他们知道，还有人没走。'),
    { act: ['end'] },
  ],

  // ================= 沈砚（幽灵） =================
  shen_oldstreet: [
    say('沈砚', '你手里的信，是我的。'),
    say('沈砚', '三十年前我没能送出去。雾把它还回来了，连同一个空着的收信人。'),
    say('沈砚', '别急着交给任何人。先去看看海关的档案，再看看灯塔的灯。看完之后，你再决定这封信属于谁。'),
    { act: ['flag:shen_met=1', 'end'] },
  ],
  shen_cave: [
    say('沈砚', '你来了。海蚀洞的岩壁记得所有名字，比海关记得清楚。'),
    say('沈砚', '我弟弟还在塔上吧。他点灯的样子，和我一样笨。'),
    say('沈砚', '最后一封信，别为了我送。为了那些还在等回信的人。'),
    { act: ['flag:shen_cave=1', 'end'] },
  ],

  // ================= 钟楼守夜人（战斗前独白，用战斗 intro 代替） =================
};

// 根据游戏状态挑选 NPC 对话
export function npcDialogue(game, npcId) {
  const f = game.flags;
  const q = (id) => game.questStatus(id);
  switch (npcId) {
    case 'erin': {
      if (!q('q1_letter') || q('q1_letter') === 'none') {
        if (f.hesitated) return 'erin_intro';
        return 'erin_intro';
      }
      if (q('q1_letter') === 'active') {
        if (!game.hasItem('stamp')) return 'erin_menu';
        if (f.opened_letter === undefined) return 'erin_letterchoice';
        return 'erin_menu';
      }
      if (game.chapter >= 4) return 'erin_ch4';
      if (game.chapter === 3) return 'erin_ch3';
      if (game.chapter === 2) return 'erin_ch2';
      return 'erin_menu';
    }
    case 'laotao': {
      if (q('q2_fogpost') === 'return') return 'laotao_bossDone';
      if ((q('q1_letter') === 'active' || q('q1_letter') === 'return') && game.hasItem('letter') && game.hasItem('stamp')) return 'laotao_letter';
      if (q('q3_breakfast') === 'active' && game.hasItem('bread')) return 'laotao_q3';
      if (game.chapter >= 4) return 'laotao_ch4';
      if (game.chapter === 3) return 'laotao_ch3';
      if (game.chapter === 2) return 'laotao_ch2';
      return 'laotao_wait';
    }
    case 'paperboy': {
      if (q('q4_lostparcel') === 'return') return 'paperboy_done';
      if (q('q4_lostparcel') === 'active') return 'paperboy_thanks';
      if (game.chapter === 1 && !q('q4_lostparcel')) return 'paperboy_quest';
      return 'paperboy_chat';
    }
    case 'apo': {
      if (q('q15_wreckparcel') === 'return') return 'apo_q15';
      if (q('q15_wreckparcel') === 'active' && game.hasItem('old_stamp')) return 'apo_q15';
      if (q('q3_breakfast') === 'return') return 'apo_done';
      if (q('q8_echo') === 'return') return 'apo_echoDone';
      if (f.echo_heard && q('q8_echo') === 'active') return 'apo_echoDone';
      if (game.chapter >= 4) return 'apo_ch4';
      if (game.chapter === 3) return 'apo_ch2';
      if (game.chapter === 2) return q('q8_echo') ? 'apo_echoDone' : 'apo_q8';
      if (!q('q3_breakfast') || q('q3_breakfast') === 'none') return 'apo_quest';
      return 'apo_tip';
    }
    case 'watchmaker': {
      if (q('q6_clock') === 'return') return 'watchmaker_clockDone';
      if (q('q5_address') === 'active' && !game.hasItem('gear')) return 'watchmaker_need';
      if (q('q5_address') === 'return' && !q('q6_clock')) return 'watchmaker_q6';
      if (q('q5_address') === 'active') return 'watchmaker_q6';
      if (q('q5_address') === 'return') return 'watchmaker_q6';
      return 'watchmaker_q5';
    }
    case 'flea': return 'flea_menu';
    case 'landlord': {
      if (q('q7_fakepost') === 'return') return 'landlord_done';
      if (q('q7_fakepost') === 'active') return 'landlord_tip';
      if (!q('q7_fakepost')) return 'landlord_q7';
      return 'landlord_chat';
    }
    case 'officer': {
      if (q('q11_smuggler') === 'return') return 'officer_q11done';
      if (q('q9_customs') === 'return') return 'officer_done';
      if (q('q9_customs') === 'active' && game.questStep('q9_customs') >= 2) return 'officer_done';
      if (!q('q9_customs') || q('q9_customs') === 'none') return 'officer_q9';
      if (!q('q11_smuggler') && game.chapter === 3) return 'officer_q11';
      return 'officer_chat';
    }
    case 'archivist': {
      if (q('q10_tidearchive') === 'return') return 'archivist_done';
      if (q('q10_tidearchive') === 'active') return 'archivist_tip';
      if (game.chapter === 3 && !q('q10_tidearchive')) return 'archivist_q10';
      return 'archivist_chat';
    }
    case 'smuggler': {
      if (q('q11_smuggler') === 'active' && game.hasItem('flare')) return 'smuggler_list_take';
      if (f.q11_asked && q('q11_smuggler') === 'active') return 'smuggler_list';
      return 'smuggler_menu';
    }
    case 'keeper': {
      if (q('q16_unsent') === 'return') return 'keeper_unsentDone';
      if (q('q16_unsent') === 'active' && game.flags.unsent_found) return 'keeper_unsentDone';
      if (q('q13_keeper') === 'return') return 'keeper_light';
      if (q('q13_keeper') === 'active') return 'keeper_light';
      if (game.chapter === 4) {
        if (!q('q14_lastshift')) return 'keeper_q13';
        if (!q('q15_wreckparcel') && !f.q15_started) return 'keeper_q15';
        if (!q('q16_unsent') && !f.q16_started) return 'keeper_q16';
        return 'keeper_chat';
      }
      return 'keeper_q13';
    }
    case 'shen': return game.sceneId === 'seacave' ? 'shen_cave' : 'shen_oldstreet';
    default: return null;
  }
}
