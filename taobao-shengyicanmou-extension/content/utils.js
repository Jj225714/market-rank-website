/**
 * 工具函数模块
 * 提供数据导出、店铺名获取等共享功能
 */

// 店铺名缓存
const shopNameCache = {};

window.Utils = {
  /**
   * 导出数据到Excel/CSV
   */
  exportToExcel(data) {
    if (typeof XLSX === 'undefined') {
      alert('Excel库未加载');
      return;
    }

    if (!data || data.length === 0) {
      alert('没有数据可导出');
      return;
    }

    let headers = [];
    let rows = [];
    const isAnalysisDetailData = data[0].brandName !== undefined;

    if (isAnalysisDetailData) {
      headers = ['序号', '品牌名/属性值', '支付买家数', '支付金额占比', '支付金额环比增速', '动销商品环比增速'];
      rows = data.map(item => [
        item.index,
        item.brandName,
        item.payBuyerCount,
        item.payAmountRate,
        item.payAmountGrowth,
        item.dynamicSaleRate
      ]);
    } else {
      headers = ['商品标题', '商品链接', '商品ID', '支付单量', '件单价', '店铺名'];
      rows = data.map(item => [
        item.productTitle,
        item.productUrl,
        item.productId,
        item.payOrderVolume || item.sales,
        item.perItemPrice || item.price,
        item.shopName || ''
      ]);
    }

    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, isAnalysisDetailData ? '分析明细数据' : '商品数据');

    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    const filename = isAnalysisDetailData ? `分析明细数据_${timestamp}.csv` : `商品数据_${timestamp}.csv`;
    XLSX.writeFile(wb, filename);
  },

  /**
   * 获取店铺名称
   */
  async fetchShopName(itemUrl) {
    console.log('[Utils] 开始获取店铺名:', itemUrl);

    if (shopNameCache[itemUrl]) {
      return shopNameCache[itemUrl];
    }

    try {
      const shopName = await this.fetchViaIframe(itemUrl);
      if (shopName) {
        shopNameCache[itemUrl] = shopName;
        return shopName;
      }
    } catch (err) {
      console.log('[Utils] 获取失败:', err.message);
    }

    return null;
  },

  /**
   * 通过 iframe 获取店铺名
   */
  fetchViaIframe(itemUrl) {
    return new Promise((resolve) => {
      const iframe = document.createElement('iframe');
      iframe.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;visibility:hidden;';
      iframe.src = itemUrl;

      let resolved = false;
      const timeout = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
          resolve(null);
        }
      }, 10000);

      iframe.onload = () => {
        try {
          const doc = iframe.contentDocument || iframe.contentWindow.document;
          const html = doc.documentElement.outerHTML;
          const shopName = this.extractShopNameFromHtml(html);
          if (shopName && !resolved) {
            resolved = true;
            clearTimeout(timeout);
            shopNameCache[itemUrl] = shopName;
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
            resolve(shopName);
          } else if (!resolved) {
            resolved = true;
            clearTimeout(timeout);
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
            resolve(null);
          }
        } catch (err) {
          if (!resolved) {
            resolved = true;
            clearTimeout(timeout);
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
            resolve(null);
          }
        }
      };

      document.body.appendChild(iframe);
    });
  },

  /**
   * 从 HTML 中提取店铺名
   */
  extractShopNameFromHtml(html) {
    const patterns = [
      /<span[^>]*class="[^"]*shopName--[a-zA-Z0-9]+[^"]*"[^>]*title="([^"]+)"[^>]*>[^<]*<\/span>/i,
      /<span[^>]*class="[^"]*shopName[^"]*"[^>]*title="([^"]+)"[^>]*>([^<]+)<\/span>/i,
      /"shopName":[\s"]*"([^"]+)"/i,
      /"sellerNick":[\s"]*"([^"]+)"/i
    ];

    for (const pattern of patterns) {
      const match = html.match(pattern);
      if (match && match[1]) {
        return match[1].trim();
      }
    }

    return null;
  }
};

console.log('[Utils] 工具模块已加载');
