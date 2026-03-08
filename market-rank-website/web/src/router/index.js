import { createRouter, createWebHistory } from 'vue-router'
import Layout from '../components/Layout.vue'

const routes = [
  {
    path: '/',
    component: Layout,
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('../views/Dashboard.vue'),
        meta: { title: '数据概览' }
      },
      {
        path: 'products',
        name: 'Products',
        component: () => import('../views/Products.vue'),
        meta: { title: '热销商品' }
      },
      {
        path: 'shops',
        name: 'Shops',
        component: () => import('../views/Shops.vue'),
        meta: { title: '热销店铺' }
      },
      {
        path: 'keywords',
        name: 'Keywords',
        component: () => import('../views/Keywords.vue'),
        meta: { title: '关键词排行' }
      },
      {
        path: 'trends',
        name: 'Trends',
        component: () => import('../views/Trends.vue'),
        meta: { title: '趋势分析' }
      }
    ]
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router
