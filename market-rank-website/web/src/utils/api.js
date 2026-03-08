import axios from 'axios'

const api = axios.create({
  baseURL: '/api/v1',
  timeout: 10000
})

// 请求拦截器
api.interceptors.request.use(
  (config) => {
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// 响应拦截器
api.interceptors.response.use(
  (response) => {
    return response.data
  },
  (error) => {
    ElMessage.error(error.response?.data?.error || '请求失败')
    return Promise.reject(error)
  }
)

// 数据概览
export const getOverview = (params) => api.get('/dashboard/overview', { params })

// 热销商品
export const getHotProducts = (params) => api.get('/dashboard/hot-products', { params })

// 热销店铺
export const getHotShops = (params) => api.get('/dashboard/hot-shops', { params })

// 关键词排行
export const getKeywords = (params) => api.get('/dashboard/keywords', { params })

// 趋势分析
export const getTrends = (params) => api.get('/dashboard/trends', { params })

// 类目列表
export const getCategories = () => api.get('/categories')

export default api
