import { createRouter, createWebHistory } from 'vue-router'

import { useCatalog } from '../store/catalog'

const routes = [
  { path: '/', name: 'home', component: () => import('../views/Home/index.vue') },
  { path: '/search', name: 'search', component: () => import('../views/Search/index.vue') },
  { path: '/song/:id', name: 'song-detail', component: () => import('../views/Detail/index.vue') },
  { path: '/favorite', name: 'favorite', component: () => import('../views/Favorite/index.vue') },
  {
    path: '/recent',
    name: 'recent',
    component: () => import('../views/Favorite/index.vue'),
    props: { recent: true },
  },
  {
    path: '/recommend',
    name: 'recommend',
    component: () => import('../views/Recommend/index.vue'),
  },
  { path: '/player', name: 'player', component: () => import('../views/Player/index.vue') },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, saved) {
    if (saved) return saved
    return { top: 0 }
  },
})

// A shared track URL is an explicit choice of catalog, also on back/forward navigation.
router.afterEach((to, from, failure) => {
  if (!failure && to.name === 'song-detail')
    useCatalog().full = /^(audius|jamendo):/.test(to.params.id)
})
export default router
