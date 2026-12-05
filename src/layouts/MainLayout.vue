<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  LayoutDashboard,
  Users,
  Swords,
  History,
  Settings,
  Trophy,
  LogOut,
  UserPlus,
  HardDrive,
} from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import { usePlayersStore } from '@/stores/players'
import { useSessionsStore } from '@/stores/sessions'
import GuestMigrationBanner from '@/components/sessions/GuestMigrationBanner.vue'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const playersStore = usePlayersStore()
const sessionsStore = useSessionsStore()

const navItems = [
  { name: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { name: 'Players', to: '/players', icon: Users },
  { name: 'Matchmaking', to: '/matchmaking', icon: Swords },
  { name: 'History', to: '/history', icon: History },
  { name: 'Settings', to: '/settings', icon: Settings },
]

const activeSessionName = computed(() => sessionsStore.activeBundle?.session.sessionName ?? null)

async function hydrateAppData() {
  await Promise.all([sessionsStore.loadSessions(), playersStore.loadSavedPlayers()])
}

onMounted(() => {
  hydrateAppData()
})

watch(
  () => authStore.user?.uid,
  (uid) => {
    if (uid) {
      hydrateAppData()
    }
  },
)

async function handleLogout() {
  await authStore.logout()
  sessionsStore.clear()
  playersStore.clear()
  router.push('/login')
}

function goRegisterFromGuest() {
  router.push('/register')
}
</script>

<template>
  <div class="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
    <!-- Desktop Sidebar -->
    <aside
      class="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#14213D] text-white z-30"
    >
      <div class="px-5 py-5 flex items-center gap-3 border-b border-white/10">
        <div class="w-10 h-10 rounded-xl bg-[#16A34A] flex items-center justify-center shrink-0">
          <Trophy class="w-5 h-5 text-white" />
        </div>
        <div class="min-w-0">
          <p class="text-base font-extrabold tracking-tight leading-tight">CourtStack</p>
          <p class="text-[11px] text-slate-300 truncate">
            {{ activeSessionName || 'No active session' }}
          </p>
        </div>
      </div>

      <nav class="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors"
          :class="
            route.path === item.to
              ? 'bg-white text-[#14213D] shadow-sm'
              : 'text-slate-300 hover:bg-white/10 hover:text-white'
          "
        >
          <component :is="item.icon" class="w-5 h-5 shrink-0" />
          <span>{{ item.name }}</span>
        </RouterLink>
      </nav>

      <!-- Mode & User Footer -->
      <div class="p-4 border-t border-white/10 space-y-3">
        <div
          v-if="!authStore.firebaseEnabled"
          class="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/30 text-[11px] text-amber-200"
        >
          <HardDrive class="w-3.5 h-3.5 shrink-0" />
          <span>Local Dev Mode</span>
        </div>

        <div class="flex items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="text-sm font-semibold text-white truncate">
              {{ authStore.user?.username || 'Organizer' }}
            </p>
            <p class="text-xs text-slate-400 truncate">
              {{ authStore.isGuest ? 'Guest Mode (Temporary)' : authStore.user?.email }}
            </p>
          </div>
          <button
            type="button"
            title="Sign out"
            class="p-2 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
            @click="handleLogout"
          >
            <LogOut class="w-4 h-4" />
          </button>
        </div>

        <button
          v-if="authStore.isGuest"
          type="button"
          class="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-[#16A34A] hover:bg-green-700 text-white text-xs font-semibold transition-colors"
          @click="goRegisterFromGuest"
        >
          <UserPlus class="w-3.5 h-3.5" />
          <span>Create Account to Save</span>
        </button>
      </div>
    </aside>

    <!-- Mobile Top Header -->
    <header
      class="lg:hidden sticky top-0 z-30 bg-[#14213D] text-white px-4 py-3 flex items-center justify-between shadow-sm"
    >
      <div class="flex items-center gap-2.5 min-w-0">
        <div class="w-8 h-8 rounded-lg bg-[#16A34A] flex items-center justify-center shrink-0">
          <Trophy class="w-4 h-4 text-white" />
        </div>
        <div class="min-w-0">
          <p class="text-sm font-extrabold leading-tight truncate">CourtStack</p>
          <p class="text-[11px] text-slate-300 truncate">
            {{ activeSessionName || (authStore.isGuest ? 'Guest Mode' : authStore.user?.username) }}
          </p>
        </div>
      </div>

      <div class="flex items-center gap-2">
        <button
          v-if="authStore.isGuest"
          type="button"
          class="px-2.5 py-1.5 rounded-lg bg-[#16A34A] text-white text-xs font-semibold flex items-center gap-1"
          @click="goRegisterFromGuest"
        >
          <UserPlus class="w-3.5 h-3.5" />
          <span>Save</span>
        </button>
        <button
          type="button"
          aria-label="Sign out"
          class="p-2 rounded-lg text-slate-300 hover:bg-white/10"
          @click="handleLogout"
        >
          <LogOut class="w-4 h-4" />
        </button>
      </div>
    </header>

    <!-- Main Content Area -->
    <div class="flex-1 lg:pl-64 flex flex-col min-w-0">
      <main class="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-8">
        <!-- Guest Mode Notice -->
        <div
          v-if="authStore.isGuest"
          class="mb-4 rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-amber-900"
        >
          <div>
            <span class="font-bold">Guest Mode:</span> Your session is stored temporarily in this
            browser. Create an account anytime to save your players and history permanently.
          </div>
          <button
            type="button"
            class="font-semibold text-[#14213D] underline hover:no-underline whitespace-nowrap"
            @click="goRegisterFromGuest"
          >
            Register &amp; Save Data →
          </button>
        </div>

        <!-- Pending Guest Data Migration Banner -->
        <GuestMigrationBanner v-if="authStore.hasPendingGuestMigration" class="mb-4" />

        <RouterView />
      </main>
    </div>

    <!-- Mobile Bottom Navigation -->
    <nav
      class="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 shadow-lg safe-bottom"
    >
      <div class="grid grid-cols-5">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="flex flex-col items-center justify-center py-2.5 px-1 text-[11px] font-semibold transition-colors"
          :class="route.path === item.to ? 'text-[#14213D]' : 'text-slate-400 hover:text-slate-600'"
        >
          <div
            class="p-1.5 rounded-xl mb-0.5 transition-colors"
            :class="route.path === item.to ? 'bg-[#14213D]/10 text-[#14213D]' : ''"
          >
            <component :is="item.icon" class="w-5 h-5" />
          </div>
          <span class="truncate">{{ item.name }}</span>
        </RouterLink>
      </div>
    </nav>
  </div>
</template>
