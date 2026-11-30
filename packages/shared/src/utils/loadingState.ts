import { ref, computed } from 'vue'
import type { Router } from 'vue-router'

const routeLoading = ref(false)
const activeRequests = ref(0)

export const isGlobalLoading = computed(() => routeLoading.value || activeRequests.value > 0)
export const isRouteTransitioning = computed(() => routeLoading.value)

export function setRouteLoading(active: boolean) {
  routeLoading.value = active
}

export function beginNetworkRequest() {
  activeRequests.value++
}

export function endNetworkRequest() {
  if (activeRequests.value > 0) {
    activeRequests.value--
  }
}

/** Pasang listener navigasi pada Vue Router agar progress bar aktif selama pindah halaman */
export function attachRouterLoading(router: Router) {
  router.beforeEach((to, from) => {
    if (to.fullPath !== from.fullPath) {
      setRouteLoading(true)
    }
  })
  router.afterEach(() => {
    setRouteLoading(false)
  })
  router.onError(() => {
    setRouteLoading(false)
  })
}
