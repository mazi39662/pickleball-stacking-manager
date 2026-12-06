<script setup lang="ts">
import { ArrowLeft, Trophy, Layers, Users, BarChart3, Info } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
</script>

<template>
  <div class="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
    <!-- Left Brand Panel (Desktop) -->
    <aside
      class="hidden lg:flex lg:w-[44%] xl:w-[42%] bg-[#14213D] text-white p-10 xl:p-14 flex-col justify-between relative overflow-hidden"
    >
      <div class="relative z-10">
        <RouterLink to="/" class="inline-flex items-center gap-3 group">
          <div
            class="w-11 h-11 rounded-2xl bg-[#16A34A] flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform"
          >
            <Trophy class="w-6 h-6 text-white" />
          </div>
          <div>
            <span class="text-xl font-extrabold tracking-tight block">CourtStack</span>
            <span class="text-xs text-slate-300 font-medium">Pickleball Stacking Manager</span>
          </div>
        </RouterLink>

        <h1 class="text-3xl xl:text-4xl font-extrabold tracking-tight mt-12 leading-tight">
          Fast, effortless paddle stacking for open play.
        </h1>
        <p class="text-slate-300 mt-4 text-base leading-relaxed max-w-md">
          Manage courts, winners &amp; losers stacks, match results, and player stats in just a few
          taps — right from courtside.
        </p>

        <div class="mt-10 space-y-4">
          <div class="flex items-start gap-3.5">
            <div class="p-2 rounded-xl bg-white/10 text-green-400 shrink-0">
              <Layers class="w-5 h-5" />
            </div>
            <div>
              <p class="font-semibold text-sm">Smart Paddle Stacking</p>
              <p class="text-xs text-slate-300 mt-0.5">
                Automatic WIN-WIN, LOSE-LOSE, and mixed result queues with instant manual overrides.
              </p>
            </div>
          </div>

          <div class="flex items-start gap-3.5">
            <div class="p-2 rounded-xl bg-white/10 text-amber-400 shrink-0">
              <Users class="w-5 h-5" />
            </div>
            <div>
              <p class="font-semibold text-sm">Multi-Court Matchmaking Board</p>
              <p class="text-xs text-slate-300 mt-0.5">
                Run multiple courts simultaneously with drag-and-drop and zero double-booking.
              </p>
            </div>
          </div>

          <div class="flex items-start gap-3.5">
            <div class="p-2 rounded-xl bg-white/10 text-blue-400 shrink-0">
              <BarChart3 class="w-5 h-5" />
            </div>
            <div>
              <p class="font-semibold text-sm">Cloud Sync &amp; Guest Mode</p>
              <p class="text-xs text-slate-300 mt-0.5">
                Start immediately as a guest or save permanent player stats &amp; history with Firebase.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div class="relative z-10 text-xs text-slate-400">
        Built for pickleball organizers &amp; open-play hosts.
      </div>
    </aside>

    <!-- Right Auth Form Panel -->
    <main class="flex-1 flex flex-col items-center justify-center p-5 sm:p-8">
      <!-- Mobile Brand Header -->
      <RouterLink to="/" class="lg:hidden flex items-center gap-2.5 mb-6">
        <div class="w-10 h-10 rounded-xl bg-[#14213D] flex items-center justify-center">
          <Trophy class="w-5 h-5 text-[#16A34A]" />
        </div>
        <div>
          <span class="text-lg font-extrabold text-[#14213D] block leading-none">CourtStack</span>
          <span class="text-xs text-slate-500">Pickleball Stacking Manager</span>
        </div>
      </RouterLink>

      <div class="w-full max-w-md">
        <div class="mb-4">
          <RouterLink
            to="/"
            class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#14213D] transition-colors"
          >
            <ArrowLeft class="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </RouterLink>
        </div>
        <div
          v-if="!authStore.firebaseEnabled"
          class="mb-4 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-900"
        >
          <Info class="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span class="font-semibold">Local Development Mode:</span> Firebase env variables are not
            configured. Accounts and sessions save locally in your browser until Firebase is connected.
          </div>
        </div>

        <RouterView />
      </div>
    </main>
  </div>
</template>
