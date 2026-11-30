import { createRouter, createWebHistory, createWebHashHistory } from '@ionic/vue-router'
import type { RouteRecordRaw } from 'vue-router'
import { attachRouterLoading } from '@shared/utils/loadingState'

const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/home' },
  { path: '/login', redirect: '/home' },
  {
    path: '/home',
    name: 'Home',
    component: () => import('../views/HomeView.vue'),
  },
  {
    path: '/order/new',
    name: 'NewOrder',
    component: () => import('../views/NewOrderView.vue'),
  },
  {
    path: '/order/list',
    name: 'OrderList',
    component: () => import('../views/OrderListView.vue'),
  },
  {
    path: '/order/:id',
    name: 'OrderDetail',
    component: () => import('../views/OrderDetailView.vue'),
    props: true,
  },
  {
    path: '/order/edit/:id',
    name: 'EditOrder',
    component: () => import('../views/NewOrderView.vue'),
  },
  {
    path: '/payment/new/:orderId?',
    name: 'NewPayment',
    component: () => import('../views/NewPaymentView.vue'),
  },
  {
    path: '/invoice/:orderId',
    name: 'Invoice',
    component: () => import('../views/InvoiceView.vue'),
  },
  {
    path: '/klien',
    name: 'ClientList',
    component: () => import('../views/ClientListView.vue'),
  },
  {
    path: '/sync-log',
    name: 'SyncLog',
    component: () => import('../views/SyncLogView.vue'),
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/home',
  },
]

const isElectron = typeof window !== 'undefined' && (
  window.location.protocol === 'file:' ||
  navigator.userAgent.toLowerCase().includes('electron') ||
  import.meta.env.VITE_APP_PLATFORM === 'electron'
)

const router = createRouter({
  history: isElectron ? createWebHashHistory() : createWebHistory(import.meta.env.BASE_URL),
  routes,
})

// Lepas focus dari elemen aktif sebelum transisi halaman
// Mencegah warning Chromium: "Blocked aria-hidden on an element because its descendant retained focus"
router.beforeEach(() => {
  if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
    document.activeElement.blur()
  }
})

attachRouterLoading(router)

export default router
