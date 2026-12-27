// Historical dates refer to the account, construction, publication or standard noted in each entry.
export const chapters = [
  {
    id: "scytale", name: "密码棒", title: "斯巴达密码棒", year: "古希腊", era: "古代记载",
    principle: "下标与置换", task: "沿棒身一行行写，把 12 个字母放进纸带上对应的格子。",
    prompt: "把纸带缠在棒上横着写，展开后沿纸带读，字母的排列顺序就变了。",
    steps: ["备好纸带", "绕上棒身", "写第一行", "转棒续写", "展开纸带", "读出密文"],
    note: "普鲁塔克在《莱山德传》第十九节记述了这种传信方式。这里用等宽方格复原其中一种绕法。字母本身都还在，变化的是读写顺序。",
    source: "Plutarch, Life of Lysander, 19", url: "https://www.perseus.tufts.edu/hopper/text?doc=Plut.+Lys.+19",
  },
  {
    id: "caesar", name: "凯撒", title: "凯撒移位密码", year: "古罗马", era: "公元前 1 世纪",
    principle: "模加法", task: "拖动指针或点选字母。过了 Z，怎么知道自己到了第几格？",
    prompt: "消息的顺序不变，每个字母沿字母表走相同的步数。走到 Z 之后，回到 A。",
    steps: ["选一个字母", "给字母编号", "沿圆周移位", "取余数", "换回字母", "读出密文"],
    note: "苏埃托尼乌斯记载，凯撒曾用 D 代替 A。这里借用今天的 26 个英文字母演示。钟面每 12 小时回到原处，这个字盘每 26 格回到原处，数学上叫模运算。",
    source: "Suetonius, Julius Caesar, 56", url: "https://www.perseus.tufts.edu/hopper/text?doc=Suet.+Jul.+56",
  },
  {
    id: "vigenere", name: "维吉尼亚", title: "维吉尼亚密码", year: "16 世纪", era: "16 世纪",
    principle: "周期与加法", task: "按明文找列，按密钥找行。点出六个交点，拼成密文。",
    prompt: "如果每个字母走的步数都由一个关键词来定，会发生什么？",
    steps: ["重复密钥", "第一个字母", "第二个字母", "第三个字母", "第四个字母", "第五个字母", "第六个字母", "合并密文"],
    note: "字母照旧从 0 开始编号。把消息和重复的关键词上下对齐，同列相加后对 26 取余。贝拉索在 1553 年发表过这种多表替换的早期形式，后世常用维吉尼亚的名字称呼它。",
    source: "Encyclopaedia Britannica · Vigenère cipher", url: "https://www.britannica.com/topic/Vigenere-cipher",
  },
  {
    id: "rotor", name: "转子", title: "会转动的替换表", year: "1910 年代", era: "20 世纪初",
    principle: "复合映射", task: "按外圈的字母，沿接线点出对应的内圈字母，再转动一格。",
    prompt: "按两次相同的键。转子转过一格，电流就会沿着另一条路线走。",
    steps: ["接通前", "输入字母", "沿接线通过", "输出字母", "转动一格", "再次输入", "连续输出"],
    note: "把转子的每一根接线看成一对输入和输出。这里画的是六个触点的单转子模型，方便追踪每一次接通。历史上的转子机可以串联多个转子，还有不同的步进方式。",
    source: "Crypto Museum · How Enigma works", url: "https://www.cryptomuseum.com/crypto/enigma/working.htm",
  },
  {
    id: "xor", name: "异或", title: "一次一密与异或", year: "1917 起", era: "1917 年起",
    principle: "模二加法", task: "对照明文和密钥，拨动最下面的八个开关，做出密文字节。",
    prompt: "电报把字母变成一串信号。把消息和密钥上下对齐，每一列只需比较两位。",
    steps: ["字符编码", "取一次性密钥", "逐位异或", "得到密文", "还原明文"],
    note: "弗纳姆的电传系统用电信号逐位组合消息与密钥。一次一密还要求密钥均匀随机、独立、与消息等长、保密且只使用一次。这里用一个字节举例，八列分别计算。",
    source: "Vernam, Secret Signaling System, 1919", url: "https://patents.google.com/patent/US1310719A/en",
  },
  {
    id: "dh", name: "密钥交换", title: "Diffie–Hellman 密钥交换", year: "1976", era: "1976 年",
    principle: "模幂", task: "在余数盘上替 Alice 算出公开值，和 Bob 交换，再走一轮。",
    prompt: "两人各自保留一个数，只交换计算后的公开值，为什么最后算到了一起？",
    steps: ["约定参数", "各选私数", "算出公值", "交换公值", "各自计算", "得到同一值"],
    note: "双方最后算出的幂指数分别是 ab 和 ba。乘法交换律保证这两个数相等。这里用小整数演算，实际协议还要认证身份，再从共享值派生密钥。",
    source: "Diffie & Hellman, New Directions in Cryptography", url: "https://doi.org/10.1109/TIT.1976.1055638",
  },
  {
    id: "rsa", name: "RSA", title: "RSA 公钥加密", year: "1978", era: "1978 年论文",
    principle: "幂与取余", task: "选一个数字寄给收件人。亲手做乘法和取余，看看密文怎样还原。",
    prompt: "收件人公布一把用来加密的公钥，自己留下配套的私钥。看看两个指数怎样配合。",
    steps: ["选择素数", "计算模数", "配对指数", "发布公钥", "发送密文", "还原消息"],
    note: "这是一道只用小整数的算术题。实际加密还要按标准对消息进行随机化编码，例如 RSA-OAEP。应用程序应使用成熟的密码库。",
    source: "RFC 8017 · PKCS #1 v2.2", url: "https://www.rfc-editor.org/rfc/rfc8017#section-7.1",
  },
  {
    id: "curve", name: "椭圆曲线", title: "曲线上的加法", year: "1985", era: "1985 年",
    principle: "点加法", task: "移动曲线上的点，再把第三个交点翻到横轴的另一侧。",
    prompt: "两点相加，结果也是一个点。用一条直线，找出它落在哪里。",
    steps: ["在曲线上取点", "连接两点", "找到第三个交点", "关于横轴翻转", "核对坐标"],
    note: "实数曲线适合看清直线和交点。密码协议通常在有限域上计算，点阵里看不到连续的曲线。这里用模 7 的小例子练习判断点的位置，实数加法只演示两点横坐标不同的情形。",
    source: "RFC 6090 · Elliptic Curve Groups", url: "https://www.rfc-editor.org/rfc/rfc6090#section-3",
  },
  {
    id: "aes", name: "AES", title: "AES 的十轮加密", year: "2001", era: "2001 年",
    principle: "循环置换", task: "拖动每一行，把四行字节向左循环移动 0、1、2、3 格。",
    prompt: "把 16 个字节按列放进方阵，跟着一个字节看它怎样被替换、移动，再与其他字节混合。",
    steps: ["输入分组", "初始轮密钥加", "字节代换", "行移位", "列混合", "轮密钥加", "第 2 至 9 轮", "第 10 轮"],
    note: "AES 每次处理 128 位，也就是 16 个字节。AES-128 的 128 指密钥位数。它做 10 轮变换，最后一轮省略列混合。实际传输长消息还需要合适的工作模式，例如 AES-GCM。",
    source: "NIST FIPS 197 · AES", url: "https://doi.org/10.6028/NIST.FIPS.197-upd1",
  },
  {
    id: "hash", name: "SHA-256", title: "消息怎样变成摘要", year: "2002", era: "2002 年",
    principle: "位旋转", task: "转动 32 位的数字，做三次循环右移，再合成一个新字。",
    prompt: "输入可以有长有短，SHA-256 输出的摘要总占 32 个字节。",
    steps: ["字符编码", "追加一位 1", "补零与长度", "切分消息块", "扩展消息", "压缩 64 轮", "输出摘要"],
    note: "两个十六进制数字表示一个字节。把摘要的 64 个十六进制数字两两分组，就能数出 32 个字节。接收人要核对文件，还得从可信渠道取得预期摘要。",
    source: "NIST FIPS 180-4 · Secure Hash Standard", url: "https://doi.org/10.6028/NIST.FIPS.180-4",
  },
  {
    id: "signature", name: "数字签名", title: "浏览器怎样核对签名", year: "2018", era: "2018 年 · TLS 1.3",
    principle: "摘要与验签", task: "亲手签一条消息，交给收信人核对。改完文字再验一次，会怎样？",
    prompt: "签名跟消息一起传送。接收方拿到可信的公钥，就可以核对签名是否与这份消息匹配。",
    steps: ["准备消息", "生成密钥对", "签署消息", "传递消息和签名", "公钥验签"],
    note: "数字签名出现得更早。2018 年发布的 TLS 1.3 在证书认证中用 CertificateVerify 签署含上下文和握手记录摘要的数据。本例用 ECDSA 签一段短文本，只演示签名和验证两个操作，省略证书链与握手格式。",
    source: "RFC 8446 · Certificate Verify", url: "https://www.rfc-editor.org/rfc/rfc8446#section-4.4.3",
  },
  {
    id: "kem", name: "ML-KEM", title: "后量子密钥封装", year: "2024", era: "2024 年",
    principle: "多项式环", task: "把多项式乘以 x。越过最高次项时，试试怎样把它折回常数项。",
    prompt: "接收方先发出公钥。发送方产生一份共享密钥，只把封装得到的密文送回去。",
    steps: ["生成密钥对", "发送封装公钥", "封装密钥", "传送密文", "解封装", "共享密钥"],
    note: "2024 年，NIST 以 FIPS 203 发布 ML-KEM 标准。双方得到 32 字节的共享秘密后，可以通过密钥派生为后续通信准备密钥。后量子标准也包含用于数字签名的 ML-DSA 和 SLH-DSA。",
    source: "NIST FIPS 203 · ML-KEM", url: "https://doi.org/10.6028/NIST.FIPS.203",
  },
] as const;

export type ChapterId = typeof chapters[number]["id"];
export function chapterFor(id: string | undefined) {
  return chapters.find(chapter => chapter.id === id) ?? chapters[0];
}
