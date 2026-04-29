const API_BASE = '/api';

// 游戏状态
let gameState = {
  assets: 0,
  onlineCount: 0,
  totalComputers: 0,
  inUseComputers: 0,
  waitingCount: 0,
  configLevels: {},
  computers: [],
  onlinePlayers: [],
  waitingCustomers: [],
  currentCustomer: null,
  currentCheckoutPlayer: null
};

// DOM 元素
const elements = {
  assets: document.getElementById('assets'),
  onlineCount: document.getElementById('online-count'),
  deviceStatus: document.getElementById('device-status'),
  waitingCount: document.getElementById('waiting-count'),
  onlineCountBtn: document.getElementById('online-count-btn'),
  generateCustomerBtn: document.getElementById('generate-customer-btn'),
  resetBtn: document.getElementById('reset-btn'),
  waitingCustomers: document.getElementById('waiting-customers'),
  dialogPanel: document.getElementById('dialog-panel'),
  dialogCustomerName: document.getElementById('dialog-customer-name'),
  dialogContent: document.getElementById('dialog-content'),
  dialogActions: document.getElementById('dialog-actions'),
  closeDialogBtn: document.getElementById('close-dialog-btn'),
  playersModal: document.getElementById('players-modal'),
  playersTableBody: document.getElementById('players-table-body'),
  closePlayersModal: document.getElementById('close-players-modal'),
  checkoutModal: document.getElementById('checkout-modal'),
  checkoutModalBody: document.getElementById('checkout-modal-body'),
  closeCheckoutModal: document.getElementById('close-checkout-modal'),
  cancelCheckoutBtn: document.getElementById('cancel-checkout-btn'),
  confirmCheckoutBtn: document.getElementById('confirm-checkout-btn'),
  toast: document.getElementById('toast'),
  toastMessage: document.getElementById('toast-message'),
  computersHigh: document.getElementById('computers-high'),
  computersMid: document.getElementById('computers-mid'),
  computersLow: document.getElementById('computers-low'),
  zoneHighStatus: document.getElementById('zone-high-status'),
  zoneMidStatus: document.getElementById('zone-mid-status'),
  zoneLowStatus: document.getElementById('zone-low-status')
};

// API 调用函数
async function apiGet(endpoint) {
  try {
    const response = await fetch(API_BASE + endpoint);
    return await response.json();
  } catch (error) {
    console.error('API GET Error:', error);
    showToast('网络错误，请重试', 'error');
    return null;
  }
}

async function apiPost(endpoint, data = {}) {
  try {
    const response = await fetch(API_BASE + endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    });
    return await response.json();
  } catch (error) {
    console.error('API POST Error:', error);
    showToast('网络错误，请重试', 'error');
    return null;
  }
}

// 显示提示消息
function showToast(message, type = 'success') {
  elements.toastMessage.textContent = message;
  elements.toast.className = `toast ${type}`;
  
  setTimeout(() => {
    elements.toast.classList.add('hidden');
  }, 3000);
}

// 格式化货币
function formatCurrency(amount) {
  return '¥' + amount.toLocaleString('zh-CN');
}

// 格式化时间
function formatTimeLeft(ms) {
  if (ms <= 0) return '已过期';
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  
  if (minutes > 0) {
    return `${minutes}分${remainingSeconds}秒`;
  }
  return `${remainingSeconds}秒`;
}

// 格式化身份证（中间隐藏）
function formatIdCard(idCard) {
  if (!idCard || idCard.length < 10) return idCard;
  return idCard.substring(0, 4) + '****' + idCard.substring(idCard.length - 4);
}

// 更新状态栏
function updateStatusBar() {
  elements.assets.textContent = formatCurrency(gameState.assets);
  elements.onlineCount.textContent = gameState.onlineCount;
  elements.deviceStatus.textContent = `${gameState.inUseComputers}/${gameState.totalComputers}`;
  elements.waitingCount.textContent = gameState.waitingCount;
}

// 更新等待客户列表
function updateWaitingList() {
  if (gameState.waitingCustomers.length === 0) {
    elements.waitingCustomers.innerHTML = '<div class="empty-message">暂无等待客户</div>';
    return;
  }

  let html = '';
  gameState.waitingCustomers.forEach(customer => {
    const balance = customer.balance || 0;
    const cash = customer.cash || 0;
    html += `
      <div class="waiting-customer" data-id="${customer.id}">
        <div class="customer-info">
          <span class="customer-name">${customer.name}</span>
          <span class="customer-target">ID: ${customer.idCard}</span>
        </div>
        <div class="customer-info" style="margin-top: 5px;">
          <span class="customer-target" style="font-size: 12px;">目标: ${customer.targetLevelName}</span>
          <span class="customer-balance">网费: ${formatCurrency(balance)} | 现金: ${formatCurrency(cash)}</span>
        </div>
      </div>
    `;
  });
  elements.waitingCustomers.innerHTML = html;

  // 绑定点击事件
  document.querySelectorAll('.waiting-customer').forEach(el => {
    el.addEventListener('click', () => {
      const customerId = parseInt(el.dataset.id);
      startCustomerDialog(customerId);
    });
  });
}

// 更新电脑显示
function updateComputers() {
  const computersByLevel = {
    high: [],
    mid: [],
    low: []
  };

  gameState.computers.forEach(computer => {
    computersByLevel[computer.level].push(computer);
  });

  // 渲染各区域电脑
  renderComputers(elements.computersHigh, computersByLevel.high, 'high');
  renderComputers(elements.computersMid, computersByLevel.mid, 'mid');
  renderComputers(elements.computersLow, computersByLevel.low, 'low');

  // 更新区域状态
  updateZoneStatus();
}

function renderComputers(container, computers, level) {
  let html = '';
  computers.forEach(computer => {
    const isInUse = computer.status === 'in-use';
    const statusClass = isInUse ? 'in-use' : 'available';
    const icon = isInUse ? '🖥️' : '💻';
    
    let tooltip = '';
    if (isInUse && computer.player) {
      const timeLeft = computer.player.endTime - Date.now();
      tooltip = `
        <div class="tooltip">
          <div class="player-name">${computer.player.name}</div>
          <div>电脑: #${computer.id}</div>
          <div class="time-left">剩余: ${formatTimeLeft(timeLeft)}</div>
        </div>
      `;
    } else {
      tooltip = `<div class="tooltip">电脑 #${computer.id} - 空闲中</div>`;
    }

    html += `
      <div class="computer ${statusClass}" data-id="${computer.id}" data-in-use="${isInUse}">
        <div class="computer-icon">${icon}</div>
        <div class="computer-id">#${computer.id}</div>
        ${tooltip}
      </div>
    `;
  });
  container.innerHTML = html;

  // 绑定点击事件
  container.querySelectorAll('.computer[data-in-use="true"]').forEach(el => {
    el.addEventListener('click', () => {
      const computerId = parseInt(el.dataset.id);
      const computer = gameState.computers.find(c => c.id === computerId);
      if (computer && computer.player) {
        showCheckoutModal(computer.player);
      }
    });
  });
}

function updateZoneStatus() {
  const countByLevel = {
    high: { total: 0, available: 0 },
    mid: { total: 0, available: 0 },
    low: { total: 0, available: 0 }
  };

  gameState.computers.forEach(computer => {
    countByLevel[computer.level].total++;
    if (computer.status === 'available') {
      countByLevel[computer.level].available++;
    }
  });

  elements.zoneHighStatus.textContent = `${countByLevel.high.available}/${countByLevel.high.total} 台可用`;
  elements.zoneMidStatus.textContent = `${countByLevel.mid.available}/${countByLevel.mid.total} 台可用`;
  elements.zoneLowStatus.textContent = `${countByLevel.low.available}/${countByLevel.low.total} 台可用`;
}

// 开始客户对话
async function startCustomerDialog(customerId) {
  const customer = gameState.waitingCustomers.find(c => c.id === customerId);
  if (!customer) return;

  gameState.currentCustomer = customer;
  elements.dialogCustomerName.textContent = customer.name;
  
  addDialogBubble(`您好，请问${customer.targetLevelName}多少钱一小时？`, 'customer');
  
  setTimeout(() => {
    const levelConfig = gameState.configLevels[customer.targetLevel];
    const pricePerHour = levelConfig.price;
    const balance = customer.balance || 0;
    const cash = customer.cash || 0;
    
    addDialogBubble(`您好，${customer.targetLevelName}是${formatCurrency(pricePerHour)}一小时。您当前网费余额${formatCurrency(balance)}，携带现金${formatCurrency(cash)}。`, 'cashier');
    
    setTimeout(() => {
      if (balance < pricePerHour) {
        if (balance === 0) {
          addDialogBubble(`您的网费余额为0，请先充值。`, 'cashier');
        } else {
          addDialogBubble(`您的余额不足（需要至少${formatCurrency(pricePerHour)}），请先充值。`, 'cashier');
        }
        setTimeout(() => {
          showRechargeOptions(customer, customer.targetLevel);
        }, 500);
      } else {
        addDialogBubble(`您的余额足够。请问您想上几个小时？或者需要充值吗？`, 'cashier');
        setTimeout(() => {
          showOptionsAfterPrice(customer, customer.targetLevel);
        }, 500);
      }
    }, 500);
  }, 500);

  elements.dialogPanel.classList.remove('hidden');
}

// 添加对话气泡
function addDialogBubble(text, type) {
  const bubble = document.createElement('div');
  bubble.className = `dialog-bubble ${type}`;
  bubble.textContent = text;
  elements.dialogContent.appendChild(bubble);
  elements.dialogContent.scrollTop = elements.dialogContent.scrollHeight;
}

// 显示充值选项
function showRechargeOptions(customer, level) {
  const cash = customer.cash || 0;
  const levelConfig = gameState.configLevels[level];
  const pricePerHour = levelConfig.price;
  
  let optionsHtml = '';
  const rechargeAmounts = [pricePerHour, pricePerHour * 2, pricePerHour * 3, pricePerHour * 5];
  
  for (const amount of rechargeAmounts) {
    if (amount <= cash) {
      optionsHtml += `<button class="hours-btn" data-amount="${amount}">充值 ${formatCurrency(amount)}</button>`;
    }
  }
  
  if (cash > 0) {
    const maxRecharge = Math.min(cash, pricePerHour * 10);
    if (!rechargeAmounts.includes(maxRecharge)) {
      optionsHtml += `<button class="hours-btn" data-amount="${maxRecharge}">全部充值 (${formatCurrency(maxRecharge)})</button>`;
    }
  }
  
  elements.dialogActions.innerHTML = `
    <div class="hours-selector">
      <div style="color: #ffd93d; margin-bottom: 10px; font-size: 13px;">可充值金额（从现金中扣除）：</div>
      <div class="hours-options">
        ${optionsHtml || '<div style="color: #ff6b6b;">现金不足，无法充值</div>'}
      </div>
    </div>
  `;
  
  document.querySelectorAll('.hours-btn[data-amount]').forEach(btn => {
    btn.addEventListener('click', () => {
      const amount = parseInt(btn.dataset.amount);
      doRecharge(amount, level);
    });
  });
}

// 余额足够时显示选项
function showOptionsAfterPrice(customer, level) {
  const cash = customer.cash || 0;
  
  let rechargeBtnHtml = '';
  if (cash > 0) {
    rechargeBtnHtml = `<button class="btn" id="recharge-btn">充值</button>`;
  }
  
  elements.dialogActions.innerHTML = `
    <button class="btn" id="select-hours-btn">选择上网时长</button>
    ${rechargeBtnHtml}
  `;
  
  document.getElementById('select-hours-btn').addEventListener('click', () => {
    addDialogBubble(`我要上网。`, 'customer');
    setTimeout(() => {
      showHoursSelector(customer, level);
    }, 300);
  });
  
  const rechargeBtn = document.getElementById('recharge-btn');
  if (rechargeBtn) {
    rechargeBtn.addEventListener('click', () => {
      addDialogBubble(`我要充值。`, 'customer');
      setTimeout(() => {
        showRechargeOptions(customer, level);
      }, 300);
    });
  }
}

// 执行充值
async function doRecharge(amount, level) {
  const customer = gameState.currentCustomer;
  
  addDialogBubble(`我要充值${formatCurrency(amount)}。`, 'customer');
  
  addDialogBubble('好的，正在为您充值...', 'system');
  
  const result = await apiPost('/customer/recharge', {
    customerId: customer.id,
    amount: amount
  });
  
  if (result && result.success) {
    addDialogBubble(`${result.message}，当前余额${formatCurrency(result.customer.balance)}，剩余现金${formatCurrency(result.customer.cash)}。`, 'system');
    showToast(`充值成功！+${formatCurrency(amount)}`, 'success');
    
    gameState.currentCustomer.balance = result.customer.balance;
    gameState.currentCustomer.cash = result.customer.cash;
    
    await refreshGameData();
    
    setTimeout(() => {
      addDialogBubble(`充值成功！请问您想上几个小时？`, 'cashier');
      setTimeout(() => {
        showHoursSelector(gameState.currentCustomer, level);
      }, 500);
    }, 500);
  } else {
    addDialogBubble(`充值失败：${result?.error || '未知错误'}`, 'system');
    showToast('充值失败，请重试', 'error');
  }
}

// 显示时长选择器
function showHoursSelector(customer, level) {
  const levelConfig = gameState.configLevels[level];
  const maxHours = Math.floor(customer.balance / levelConfig.price);
  
  let optionsHtml = '';
  for (let i = 1; i <= Math.min(maxHours, 5); i++) {
    const totalCost = levelConfig.price * i;
    optionsHtml += `<button class="hours-btn" data-hours="${i}" data-cost="${totalCost}">${i}小时 (${formatCurrency(totalCost)})</button>`;
  }

  elements.dialogActions.innerHTML = `
    <div class="hours-selector">
      <div class="hours-options">
        ${optionsHtml}
      </div>
    </div>
  `;

  // 绑定时长选择事件
  document.querySelectorAll('.hours-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.hours-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      
      const hours = parseInt(btn.dataset.hours);
      const cost = parseInt(btn.dataset.cost);
      
      showConfirmCheckin(hours, cost, level);
    });
  });
}

// 显示确认上机
function showConfirmCheckin(hours, cost, level) {
  const customer = gameState.currentCustomer;
  const levelConfig = gameState.configLevels[level];
  
  addDialogBubble(`我要上${hours}小时。`, 'customer');
  
  setTimeout(() => {
    addDialogBubble(`好的，${hours}小时总共${formatCurrency(cost)}，您携带了${formatCurrency(customer.balance)}，余额足够。确认上机吗？`, 'cashier');
    
    elements.dialogActions.innerHTML = `
      <button class="btn" id="cancel-checkin-btn">取消</button>
      <button class="btn" id="confirm-checkin-btn">确认上机</button>
    `;
    
    document.getElementById('cancel-checkin-btn').addEventListener('click', () => {
      closeDialog();
    });
    
    document.getElementById('confirm-checkin-btn').addEventListener('click', () => {
      doCheckin(hours, level);
    });
  }, 500);
}

// 执行上机
async function doCheckin(hours, level) {
  const customer = gameState.currentCustomer;
  
  addDialogBubble('好的，正在为您登记...', 'system');
  
  const result = await apiPost('/customer/checkin', {
    customerId: customer.id,
    level: level,
    hours: hours
  });
  
  if (result && result.success) {
    addDialogBubble(`${result.message}`, 'system');
    showToast(`${customer.name} 上机成功！`, 'success');
    
    setTimeout(() => {
      closeDialog();
      refreshGameData();
    }, 1000);
  } else {
    addDialogBubble(`登记失败：${result?.error || '未知错误'}`, 'system');
    showToast('上机失败，请重试', 'error');
  }
}

// 关闭对话
function closeDialog() {
  elements.dialogPanel.classList.add('hidden');
  elements.dialogContent.innerHTML = '';
  elements.dialogActions.innerHTML = '';
  gameState.currentCustomer = null;
}

// 显示在线玩家列表
async function showPlayersModal() {
  await refreshOnlinePlayers();
  renderPlayersTable();
  elements.playersModal.classList.remove('hidden');
}

// 渲染玩家表格
function renderPlayersTable() {
  if (gameState.onlinePlayers.length === 0) {
    elements.playersTableBody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; color: #666; padding: 30px;">暂无在线玩家</td>
      </tr>
    `;
    return;
  }

  let html = '';
  const now = Date.now();
  
  gameState.onlinePlayers.forEach(player => {
    const timeLeft = player.endTime - now;
    const zoneClass = `zone-${player.level}`;
    
    const timeLeftMs = Math.max(0, timeLeft);
    const totalDurationMs = player.endTime - player.startTime;
    const remainingRatio = timeLeftMs / totalDurationMs;
    const remainingFee = Math.round(player.totalCost * remainingRatio);
    
    html += `
      <tr>
        <td class="computer-col">#${player.computerId}</td>
        <td class="name-col">${player.name}</td>
        <td class="id-card-col">${player.idCard}</td>
        <td class="zone-col"><span class="${zoneClass}">${player.levelName}</span></td>
        <td class="balance-col">${formatCurrency(remainingFee)}</td>
        <td class="time-col">${formatTimeLeft(timeLeft)}</td>
        <td class="action-col">
          <button class="btn btn-danger btn-small checkout-btn" data-player-id="${player.id}">下机</button>
        </td>
      </tr>
    `;
  });
  
  elements.playersTableBody.innerHTML = html;

  // 绑定下机按钮事件
  document.querySelectorAll('.checkout-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const playerId = parseInt(btn.dataset.playerId);
      const player = gameState.onlinePlayers.find(p => p.id === playerId);
      if (player) {
        elements.playersModal.classList.add('hidden');
        showCheckoutModal(player);
      }
    });
  });
}

// 显示下机确认弹窗
function showCheckoutModal(player) {
  gameState.currentCheckoutPlayer = player;
  
  const timeLeft = player.endTime - Date.now();
  
  elements.checkoutModalBody.innerHTML = `
    <div class="checkout-info">
      <p>确认让 <span class="highlight">${player.name}</span> 下机吗？</p>
      <p>电脑编号: <span class="highlight">#${player.computerId}</span></p>
      <p>所在区域: <span class="highlight">${player.levelName}</span></p>
      <p>剩余时间: <span class="highlight">${formatTimeLeft(timeLeft)}</span></p>
      <p>已消费: <span class="highlight">${formatCurrency(player.totalCost)}</span></p>
    </div>
  `;
  
  elements.checkoutModal.classList.remove('hidden');
}

// 执行下机
async function doCheckout() {
  const player = gameState.currentCheckoutPlayer;
  if (!player) return;
  
  const result = await apiPost('/player/checkout', {
    playerId: player.id
  });
  
  if (result && result.success) {
    showToast(`${player.name} 已下机`, 'success');
    elements.checkoutModal.classList.add('hidden');
    gameState.currentCheckoutPlayer = null;
    refreshGameData();
  } else {
    showToast('下机失败，请重试', 'error');
  }
}

// 生成客户
async function generateCustomer() {
  const result = await apiPost('/customers/generate');
  if (result) {
    showToast(`${result.name} 进入网吧`, 'success');
    refreshGameData();
  }
}

// 重置游戏
async function resetGame() {
  if (!confirm('确定要重置游戏吗？所有数据将被清除。')) return;
  
  const result = await apiPost('/game/reset');
  if (result && result.success) {
    showToast('游戏已重置', 'success');
    refreshGameData();
  }
}

// 刷新游戏数据
async function refreshGameData() {
  const [status, computers, players, customers] = await Promise.all([
    apiGet('/game/status'),
    apiGet('/computers'),
    apiGet('/players/online'),
    apiGet('/customers/waiting')
  ]);

  if (status) {
    gameState.assets = status.assets;
    gameState.onlineCount = status.onlineCount;
    gameState.totalComputers = status.totalComputers;
    gameState.inUseComputers = status.inUseComputers;
    gameState.waitingCount = status.waitingCount;
    gameState.configLevels = status.configLevels;
  }

  if (computers) gameState.computers = computers;
  if (players) gameState.onlinePlayers = players;
  if (customers) gameState.waitingCustomers = customers;

  updateStatusBar();
  updateWaitingList();
  updateComputers();
}

// 刷新在线玩家
async function refreshOnlinePlayers() {
  const players = await apiGet('/players/online');
  if (players) {
    gameState.onlinePlayers = players;
  }
}

// 检查超时玩家
async function checkTimeouts() {
  const result = await apiPost('/game/check-timeouts');
  if (result && result.checkedOut.length > 0) {
    result.checkedOut.forEach(player => {
      showToast(`${player.name} 时间到，已自动下机`, 'warning');
    });
    refreshGameData();
  }
}

// 初始化事件监听
function initEventListeners() {
  // 生成客户
  elements.generateCustomerBtn.addEventListener('click', generateCustomer);
  
  // 重置游戏
  elements.resetBtn.addEventListener('click', resetGame);
  
  // 点击在线人数显示列表
  elements.onlineCountBtn.addEventListener('click', showPlayersModal);
  
  // 关闭对话
  elements.closeDialogBtn.addEventListener('click', closeDialog);
  
  // 关闭玩家列表弹窗
  elements.closePlayersModal.addEventListener('click', () => {
    elements.playersModal.classList.add('hidden');
  });
  
  // 关闭下机确认弹窗
  elements.closeCheckoutModal.addEventListener('click', () => {
    elements.checkoutModal.classList.add('hidden');
    gameState.currentCheckoutPlayer = null;
  });
  
  elements.cancelCheckoutBtn.addEventListener('click', () => {
    elements.checkoutModal.classList.add('hidden');
    gameState.currentCheckoutPlayer = null;
  });
  
  elements.confirmCheckoutBtn.addEventListener('click', doCheckout);
  
  // 点击弹窗外部关闭
  elements.playersModal.addEventListener('click', (e) => {
    if (e.target === elements.playersModal) {
      elements.playersModal.classList.add('hidden');
    }
  });
  
  elements.checkoutModal.addEventListener('click', (e) => {
    if (e.target === elements.checkoutModal) {
      elements.checkoutModal.classList.add('hidden');
      gameState.currentCheckoutPlayer = null;
    }
  });
  
  // 键盘ESC关闭弹窗
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!elements.playersModal.classList.contains('hidden')) {
        elements.playersModal.classList.add('hidden');
      }
      if (!elements.checkoutModal.classList.contains('hidden')) {
        elements.checkoutModal.classList.add('hidden');
        gameState.currentCheckoutPlayer = null;
      }
      if (!elements.dialogPanel.classList.contains('hidden')) {
        closeDialog();
      }
    }
  });
}

// 游戏主循环
function gameLoop() {
  // 检查超时玩家
  checkTimeouts();
  
  // 更新电脑显示（主要是剩余时间）
  updateComputers();
  
  // 如果玩家列表弹窗打开，更新表格
  if (!elements.playersModal.classList.contains('hidden')) {
    refreshOnlinePlayers().then(renderPlayersTable);
  }
}

// 初始化游戏
async function init() {
  initEventListeners();
  await refreshGameData();
  
  // 启动游戏循环（每5秒检查一次）
  setInterval(gameLoop, 5000);
  
  console.log('网吧经营模拟器已启动！');
}

// 启动游戏
init();
