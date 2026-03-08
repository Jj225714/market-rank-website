/**
 * Background Service Worker
 * 后台服务，处理数据存储和跨域请求
 */

// 安装事件
chrome.runtime.onInstalled.addListener((details) => {
  console.log('[Background] 插件已安装/更新:', details.reason);

  // 初始化存储
  chrome.storage.local.set({
    extractedData: [],
    settings: {
      maxPages: 5,
      waitTime: 2000,
      autoExport: true
    }
  });
});

// 启动事件
chrome.runtime.onStartup.addListener(() => {
  console.log('[Background] 浏览器已启动');
});

// 监听来自content script和popup的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[Background] 收到消息:', message, '来自:', sender);

  switch (message.action) {
    case 'OPEN_POPUP':
      // 打开popup
      chrome.action.openPopup();
      sendResponse({ success: true });
      break;

    case 'SAVE_DATA':
      // 保存数据
      saveData(message.data)
        .then(() => sendResponse({ success: true }))
        .catch(err => sendResponse({ success: false, error: err.message }));
      return true;

    case 'GET_DATA':
      // 获取数据
      getData()
        .then(data => sendResponse({ success: true, data: data }))
        .catch(err => sendResponse({ success: false, error: err.message }));
      return true;

    case 'CLEAR_DATA':
      // 清空数据
      clearData()
        .then(() => sendResponse({ success: true }))
        .catch(err => sendResponse({ success: false, error: err.message }));
      return true;

    case 'UPLOAD_DATA':
      // 上传数据到服务器
      uploadData(message.data, message.config)
        .then(result => sendResponse({ success: true, result: result }))
        .catch(err => sendResponse({ success: false, error: err.message }));
      return true;

    default:
      // 转发消息到content script
      if (message.type) {
        // 这是从content script发来的状态更新，转发给popup
        forwardToPopup(message);
      }
      sendResponse({ success: true });
  }
});

/**
 * 保存数据到本地存储
 */
async function saveData(data) {
  if (!Array.isArray(data)) {
    throw new Error('数据格式错误');
  }

  const result = await chrome.storage.local.get(['extractedData']);
  const existingData = result.extractedData || [];

  // 合并数据，去重
  const merged = [...existingData, ...data];
  const unique = merged.filter((item, index, self) =>
    index === self.findIndex(t =>
      t.productUrl === item.productUrl && t.shopName === item.shopName
    )
  );

  await chrome.storage.local.set({ extractedData: unique });
  console.log('[Background] 数据已保存:', unique.length, '条');
}

/**
 * 获取存储的数据
 */
async function getData() {
  const result = await chrome.storage.local.get(['extractedData']);
  return result.extractedData || [];
}

/**
 * 清空数据
 */
async function clearData() {
  await chrome.storage.local.set({ extractedData: [] });
  console.log('[Background] 数据已清空');
}

/**
 * 上传数据到服务器
 */
async function uploadData(data, config) {
  const {
    url,
    method = 'POST',
    headers = {},
    apiKey
  } = config || {};

  if (!url) {
    throw new Error('未配置上传地址');
  }

  const payload = {
    timestamp: Date.now(),
    source: 'taobao_shengyicanmou',
    count: data.length,
    data: data
  };

  const response = await fetch(url, {
    method: method,
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey && { 'X-API-Key': apiKey }),
      ...headers
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error(`上传失败: HTTP ${response.status}`);
  }

  return await response.json();
}

/**
 * 转发消息到popup
 */
function forwardToPopup(message) {
  // 使用chrome.runtime.sendMessage会广播给所有监听器
  // popup页面需要监听这些消息
  chrome.runtime.sendMessage(message).catch(err => {
    // popup可能未打开，忽略错误
  });
}

/**
 * 处理下载
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'DOWNLOAD_FILE') {
    downloadFile(message.data, message.filename)
      .then(downloadId => sendResponse({ success: true, downloadId }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }
});

async function downloadFile(data, filename) {
  const blob = new Blob([data], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);

  const downloadId = await chrome.downloads.download({
    url: url,
    filename: filename,
    saveAs: true
  });

  // 清理URL
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return downloadId;
}

// 标签页更新时检查
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url?.includes('sycm.taobao.com')) {
    // 可以在这里注入内容脚本或发送消息
    console.log('[Background] 生意参谋页面已加载:', tabId);
  }
});

console.log('[Background] Service Worker 已启动');
