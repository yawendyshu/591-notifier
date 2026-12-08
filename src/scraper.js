'use strict';

const axios = require('axios');

// 591 地區代碼
const REGIONS = {
  台北市: 1,
  基隆市: 2,
  新北市: 3,
  桃園市: 6,
  新竹縣市: 10,
  苗栗縣: 12,
  台中市: 13,
  彰化縣: 15,
  南投縣: 16,
  雲林縣: 17,
  嘉義縣市: 19,
  台南市: 21,
  高雄市: 22,
  屏東縣: 25,
  宜蘭縣: 26,
  花蓮縣: 27,
  台東縣: 28,
};

// 物件類型
const HOUSE_TYPES = {
  整層住家: 1,
  獨立套房: 2,
  分租套房: 3,
  雅房: 4,
  車位: 5,
};

const BASE_URL = 'https://rent.591.com.tw';
const SEARCH_URL = `${BASE_URL}/home/search/rsList`;

async function getSession() {
  try {
    const res = await axios.get(BASE_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8',
      },
      timeout: 15000,
    });

    // 從 response header 取得 cookie
    const setCookieHeader = res.headers['set-cookie'] || [];
    const cookies = setCookieHeader.map(c => c.split(';')[0]).join('; ');

    // 從 HTML 取得 CSRF token
    const tokenMatch = res.data.match(/<meta name="csrf-token" content="([^"]+)"/);
    const csrfToken = tokenMatch ? tokenMatch[1] : '';

    return { cookies, csrfToken };
  } catch (err) {
    console.error('取得 session 失敗:', err.message);
    return { cookies: '', csrfToken: '' };
  }
}

async function fetchListings(config) {
  const regionCode = REGIONS[config.region] || 1;

  // 組建查詢參數
  const params = {
    is_new_list: 1,
    type: 1,  // 租屋列表
    region: regionCode,
    firstRow: 0,
    totalRows: config.maxListings || 30,
  };

  // 加入可選篩選條件
  if (config.rentMin) params.rentMin = config.rentMin;
  if (config.rentMax) params.rentMax = config.rentMax;
  if (config.houseType) {
    const typeCode = HOUSE_TYPES[config.houseType];
    if (typeCode) params.kind = typeCode;
  }
  if (config.section) params.section = config.section;  // 區域(如大安區)
  if (config.keyword) params.keyword = config.keyword;

  const { cookies, csrfToken } = await getSession();

  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'application/json, text/javascript, */*; q=0.01',
    'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8',
    'Referer': `${BASE_URL}/`,
    'X-Requested-With': 'XMLHttpRequest',
    'device': 'pc',
  };

  if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;
  if (cookies) headers['Cookie'] = cookies;

  try {
    const res = await axios.get(SEARCH_URL, {
      params,
      headers,
      timeout: 15000,
    });

    const data = res.data;

    if (!data || data.status !== '200') {
      console.error('591 API 回應異常:', JSON.stringify(data).slice(0, 200));
      return [];
    }

    const rows = data.data?.data || [];
    return rows.map(item => ({
      id: String(item.post_id || item.id),
      title: item.title || '(無標題)',
      price: item.price ? `${item.price} 元/月` : '價格洽詢',
      address: item.address || item.community || '',
      region: item.section_name || '',
      floor: item.floor ? `${item.floor}F / ${item.allfloor}F` : '',
      size: item.area ? `${item.area} 坪` : '',
      houseType: item.kind_name || '',
      updatedAt: item.refreshtime || '',
      url: `${BASE_URL}/${item.post_id}`,
      thumbnail: item.mainimg || '',
    }));
  } catch (err) {
    if (err.response) {
      console.error(`591 API 錯誤 ${err.response.status}:`, err.response.data?.slice?.(0, 200) || '');
    } else {
      console.error('591 請求失敗:', err.message);
    }
    return [];
  }
}

module.exports = { fetchListings, REGIONS, HOUSE_TYPES };
