const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3001;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

const DATA_FILE = path.join(__dirname, 'data', 'gameData.json');

// 确保数据目录存在
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// 配置等级
const CONFIG_LEVELS = {
  high: { name: '高端区', price: 20, computers: 8 },
  mid: { name: '中端区', price: 10, computers: 12 },
  low: { name: '平民区', price: 5, computers: 20 }
};

// 随机姓名池
const NAME_POOL = [
  '张三', '李四', '王五', '赵六', '钱七', '孙八', '周九', '吴十',
  '郑一', '王二', '冯三', '陈四', '褚五', '卫六', '蒋七', '沈八',
  '韩九', '杨十', '朱一', '秦二', '尤三', '许四', '何五', '吕六',
  '施七', '张八', '孔九', '曹十', '严一', '华二', '金三', '魏四',
  '陶五', '姜六', '戚七', '谢八', '邹九', '喻十', '柏一', '水二',
  '窦三', '章四', '云五', '苏六', '潘七', '葛八', '奚九', '范十',
  '彭一', '郎二', '鲁三', '韦四', '昌五', '马六', '苗七', '凤八',
  '花九', '方十', '俞一', '任二', '袁三', '柳四', '酆五', '鲍六',
  '史七', '唐八', '费九', '廉十', '岑一', '薛二', '雷三', '贺四',
  '倪五', '汤六', '殷七', '毕八', '郝九', '邬十', '安一', '常二'
];

// 初始化游戏数据
function initGameData() {
  if (!fs.existsSync(DATA_FILE)) {
    const initialData = {
      assets: 10000,
      onlinePlayers: [],
      waitingCustomers: [],
      computers: [],
      customerIdCounter: 1
    };

    // 初始化电脑
    let computerId = 1;
    Object.entries(CONFIG_LEVELS).forEach(([levelKey, levelConfig]) => {
      for (let i = 0; i < levelConfig.computers; i++) {
        initialData.computers.push({
          id: computerId++,
          level: levelKey,
          levelName: levelConfig.name,
          price: levelConfig.price,
          status: 'available', // available, in-use
          player: null
        });
      }
    });

    fs.writeFileSync(DATA_FILE, JSON.stringify(initialData, null, 2));
  }
}

// 读取游戏数据
function readGameData() {
  if (!fs.existsSync(DATA_FILE)) {
    initGameData();
  }
  const data = fs.readFileSync(DATA_FILE, 'utf8');
  return JSON.parse(data);
}

// 保存游戏数据
function saveGameData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// 生成6位不重复的随机ID
function generateUniqueId(data) {
  const existingIds = new Set();
  
  data.waitingCustomers.forEach(c => existingIds.add(c.idCard));
  data.onlinePlayers.forEach(p => existingIds.add(p.idCard));
  
  let id;
  let attempts = 0;
  do {
    id = String(Math.floor(100000 + Math.random() * 900000));
    attempts++;
  } while (existingIds.has(id) && attempts < 1000);
  
  return id;
}

// 生成随机客户
function generateCustomer(data) {
  const name = NAME_POOL[Math.floor(Math.random() * NAME_POOL.length)];
  const idCard = generateUniqueId(data);
  
  const levels = Object.keys(CONFIG_LEVELS);
  const targetLevel = levels[Math.floor(Math.random() * levels.length)];
  
  const targetPrice = CONFIG_LEVELS[targetLevel].price;
  const cash = targetPrice * (Math.floor(Math.random() * 5) + 1);

  const isOldCustomer = Math.random() > 0.5;
  const balance = isOldCustomer ? Math.floor(Math.random() * 50) : 0;

  const customer = {
    id: data.customerIdCounter++,
    name,
    idCard,
    targetLevel,
    targetLevelName: CONFIG_LEVELS[targetLevel].name,
    cash,
    balance,
    status: 'waiting'
  };

  data.waitingCustomers.push(customer);
  return customer;
}

// 获取游戏状态
app.get('/api/game/status', (req, res) => {
  const data = readGameData();
  const onlineCount = data.onlinePlayers.length;
  const totalComputers = data.computers.length;
  const inUseComputers = data.computers.filter(c => c.status === 'in-use').length;
  const waitingCount = data.waitingCustomers.length;

  res.json({
    assets: data.assets,
    onlineCount,
    totalComputers,
    inUseComputers,
    waitingCount,
    configLevels: CONFIG_LEVELS
  });
});

// 获取所有电脑
app.get('/api/computers', (req, res) => {
  const data = readGameData();
  res.json(data.computers);
});

// 获取在线玩家
app.get('/api/players/online', (req, res) => {
  const data = readGameData();
  res.json(data.onlinePlayers);
});

// 获取等待中的客户
app.get('/api/customers/waiting', (req, res) => {
  const data = readGameData();
  res.json(data.waitingCustomers);
});

// 生成新客户
app.post('/api/customers/generate', (req, res) => {
  const data = readGameData();
  const customer = generateCustomer(data);
  saveGameData(data);
  res.json(customer);
});

// 客户询问价格
app.post('/api/customer/ask-price', (req, res) => {
  const { customerId, level } = req.body;
  const data = readGameData();
  
  const customer = data.waitingCustomers.find(c => c.id === customerId);
  if (!customer) {
    return res.status(404).json({ error: '客户不存在' });
  }

  if (!CONFIG_LEVELS[level]) {
    return res.status(400).json({ error: '无效的配置等级' });
  }

  const levelConfig = CONFIG_LEVELS[level];
  
  const availableComputers = data.computers.filter(
    c => c.level === level && c.status === 'available'
  );

  res.json({
    customerName: customer.name,
    level: level,
    levelName: levelConfig.name,
    price: levelConfig.price,
    balance: customer.balance,
    cash: customer.cash,
    hasAvailableComputers: availableComputers.length > 0,
    availableCount: availableComputers.length
  });
});

// 客户充值
app.post('/api/customer/recharge', (req, res) => {
  const { customerId, amount } = req.body;
  const data = readGameData();
  
  const customerIndex = data.waitingCustomers.findIndex(c => c.id === customerId);
  if (customerIndex === -1) {
    return res.status(404).json({ error: '客户不存在' });
  }

  const customer = data.waitingCustomers[customerIndex];
  
  if (amount <= 0) {
    return res.status(400).json({ error: '充值金额必须大于0' });
  }

  if (customer.cash < amount) {
    return res.status(400).json({ 
      error: '现金不足',
      required: amount,
      cash: customer.cash
    });
  }

  customer.cash -= amount;
  customer.balance += amount;
  data.assets += amount;

  saveGameData(data);

  res.json({
    success: true,
    message: `${customer.name} 充值成功 ¥${amount}`,
    customer: {
      id: customer.id,
      name: customer.name,
      balance: customer.balance,
      cash: customer.cash
    },
    amount
  });
});

// 客户上机
app.post('/api/customer/checkin', (req, res) => {
  const { customerId, level, hours } = req.body;
  const data = readGameData();

  const customerIndex = data.waitingCustomers.findIndex(c => c.id === customerId);
  if (customerIndex === -1) {
    return res.status(404).json({ error: '客户不存在' });
  }

  const customer = data.waitingCustomers[customerIndex];
  
  if (!CONFIG_LEVELS[level]) {
    return res.status(400).json({ error: '无效的配置等级' });
  }

  const levelConfig = CONFIG_LEVELS[level];
  const totalCost = levelConfig.price * hours;

  if (customer.balance < totalCost) {
    return res.status(400).json({ 
      error: '余额不足',
      required: totalCost,
      balance: customer.balance
    });
  }

  const availableComputer = data.computers.find(
    c => c.level === level && c.status === 'available'
  );

  if (!availableComputer) {
    return res.status(400).json({ error: '该区域没有可用电脑' });
  }

  customer.balance -= totalCost;

  const startTime = Date.now();
  const durationMs = hours * 60 * 1000;
  const endTime = startTime + durationMs;

  data.waitingCustomers.splice(customerIndex, 1);
  
  const player = {
    id: customer.id,
    name: customer.name,
    idCard: customer.idCard,
    cash: customer.cash,
    balance: customer.balance,
    level: level,
    levelName: levelConfig.name,
    computerId: availableComputer.id,
    startTime,
    endTime,
    hours,
    pricePerHour: levelConfig.price,
    totalCost
  };

  data.onlinePlayers.push(player);

  availableComputer.status = 'in-use';
  availableComputer.player = player;

  saveGameData(data);

  res.json({
    success: true,
    message: `${customer.name} 已上机，电脑编号: ${availableComputer.id}`,
    player,
    computer: availableComputer
  });
});

// 玩家下机
app.post('/api/player/checkout', (req, res) => {
  const { playerId } = req.body;
  const data = readGameData();

  const playerIndex = data.onlinePlayers.findIndex(p => p.id === playerId);
  if (playerIndex === -1) {
    return res.status(404).json({ error: '玩家不存在' });
  }

  const player = data.onlinePlayers[playerIndex];
  
  // 更新电脑状态
  const computer = data.computers.find(c => c.id === player.computerId);
  if (computer) {
    computer.status = 'available';
    computer.player = null;
  }

  // 从在线队列移除
  data.onlinePlayers.splice(playerIndex, 1);

  saveGameData(data);

  res.json({
    success: true,
    message: `${player.name} 已下机`,
    player
  });
});

// 检查并处理超时玩家
app.post('/api/game/check-timeouts', (req, res) => {
  const data = readGameData();
  const now = Date.now();
  const checkedOut = [];

  const playersToRemove = [];

  for (let i = 0; i < data.onlinePlayers.length; i++) {
    const player = data.onlinePlayers[i];
    if (now >= player.endTime) {
      // 更新电脑状态
      const computer = data.computers.find(c => c.id === player.computerId);
      if (computer) {
        computer.status = 'available';
        computer.player = null;
      }
      checkedOut.push(player);
      playersToRemove.push(i);
    }
  }

  // 从后往前删除，避免索引问题
  for (let i = playersToRemove.length - 1; i >= 0; i--) {
    data.onlinePlayers.splice(playersToRemove[i], 1);
  }

  saveGameData(data);

  res.json({
    checkedOut,
    remaining: data.onlinePlayers.length
  });
});

// 重置游戏
app.post('/api/game/reset', (req, res) => {
  if (fs.existsSync(DATA_FILE)) {
    fs.unlinkSync(DATA_FILE);
  }
  initGameData();
  const data = readGameData();
  res.json({
    success: true,
    message: '游戏已重置',
    data
  });
});

// 初始化并启动服务器
initGameData();

app.listen(PORT, () => {
  console.log(`网吧经营游戏服务器运行在 http://localhost:${PORT}`);
});
