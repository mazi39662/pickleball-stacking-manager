<script setup lang="ts">
import { useRouter } from 'vue-router'
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Cloud,
  Layers,
  LogIn,
  Play,
  Sparkles,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  Zap,
} from 'lucide-vue-next'
import AppButton from '@/components/common/AppButton.vue'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'

const router = useRouter()
const authStore = useAuthStore()
const toast = useToast()

function handleTryGuest() {
  authStore.continueAsGuest()
  toast.info('Guest Mode active', 'Sessions are saved temporarily in this browser.')
  router.push('/dashboard')
}

const steps = [
  {
    number: '1',
    title: 'Add Your Players',
    description: 'Pick regulars from your saved roster or drop in new walk-up players in seconds.',
    color: 'bg-emerald-100 text-emerald-700',
  },
  {
    number: '2',
    title: 'Fill Courts in One Tap',
    description: 'Automatically place 4 ready players onto every open court with zero double-booking.',
    color: 'bg-sky-100 text-sky-700',
  },
  {
    number: '3',
    title: 'Tap Winner & Stack',
    description: 'Record who won and watch paddles sort straight into Winners and Losers racks.',
    color: 'bg-amber-100 text-amber-700',
  },
]

const features = [
  {
    icon: Play,
    title: 'Visual Pickleball Courts',
    description: 'See every live match on a clean court board and drag players to swap anytime.',
    accent: 'bg-emerald-50 text-emerald-600 border-emerald-100',
  },
  {
    icon: Layers,
    title: 'Simple Paddle Racks',
    description: 'Clear Winners, Losers, and Waiting racks with easy reordering and custom rules.',
    accent: 'bg-amber-50 text-amber-600 border-amber-100',
  },
  {
    icon: BarChart3,
    title: 'Instant Stats & History',
    description: 'Wins, losses, games played, and past sessions update automatically after every game.',
    accent: 'bg-sky-50 text-sky-600 border-sky-100',
  },
  {
    icon: Cloud,
    title: 'Guest Mode or Cloud Sync',
    description: 'Run open play immediately as a guest, or create an account to save everything forever.',
    accent: 'bg-indigo-50 text-indigo-600 border-indigo-100',
  },
]
</script>

<template>
  <div class="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
    <!-- Top Navbar -->
    <header class="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
      <div class="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <!-- Brand -->
        <RouterLink to="/" class="flex items-center gap-2.5 group">
          <div
            class="w-9 h-9 rounded-xl bg-[#0F1D33] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform"
          >
            <svg class="w-5 h-5 text-[#BEF264]" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="10" fill="currentColor" />
              <circle cx="9" cy="8.5" r="1.4" fill="#0F1D33" />
              <circle cx="15" cy="8.5" r="1.4" fill="#0F1D33" />
              <circle cx="7.5" cy="13.2" r="1.4" fill="#0F1D33" />
              <circle cx="12" cy="12.5" r="1.5" fill="#0F1D33" />
              <circle cx="16.5" cy="13.2" r="1.4" fill="#0F1D33" />
              <circle cx="10.2" cy="16.8" r="1.3" fill="#0F1D33" />
              <circle cx="14.2" cy="16.8" r="1.3" fill="#0F1D33" />
            </svg>
          </div>
          <div class="leading-tight">
            <span class="text-base font-extrabold text-[#14213D] tracking-tight block">
              CourtStack
            </span>
            <span class="text-[11px] font-medium text-slate-500 hidden sm:block">
              Pickleball Stacking Manager
            </span>
          </div>
        </RouterLink>

        <!-- Nav Actions -->
        <div class="flex items-center gap-2 sm:gap-2.5">
          <template v-if="authStore.isAuthenticated">
            <AppButton variant="winner" size="sm" @click="router.push('/dashboard')">
              <span>Go to Dashboard</span>
              <ArrowRight class="w-4 h-4" />
            </AppButton>
          </template>
          <template v-else>
            <RouterLink
              to="/login"
              class="px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:text-[#14213D] hover:bg-slate-100 transition-colors"
            >
              Log In
            </RouterLink>
            <AppButton variant="winner" size="sm" @click="router.push('/register')">
              <span>Get Started</span>
              <ArrowRight class="w-3.5 h-3.5" />
            </AppButton>
          </template>
        </div>
      </div>
    </header>

    <!-- Main Content -->
    <main class="flex-1">
      <!-- HERO SECTION -->
      <section class="relative overflow-hidden">
        <div
          class="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-16 sm:pt-16 sm:pb-20 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center"
        >
          <!-- Hero Left Copy -->
          <div class="lg:col-span-6 space-y-6 text-center lg:text-left">
            <div
              class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold"
            >
              <Sparkles class="w-3.5 h-3.5 text-[#16A34A]" />
              <span>Made for Pickleball Open Play</span>
            </div>

            <h1
              class="text-4xl sm:text-5xl font-black text-[#0F1D33] tracking-tight leading-[1.08]"
            >
              Run open play courts without the
              <span class="text-[#16A34A]">paddle-stack</span> chaos.
            </h1>

            <p class="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mx-auto lg:mx-0">
              Assign courts in one tap, organize Winners &amp; Losers paddle racks, and keep every
              player rotating fairly — right from courtside.
            </p>

            <!-- Hero CTAs -->
            <div
              class="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-1"
            >
              <template v-if="authStore.isAuthenticated">
                <AppButton variant="winner" size="lg" @click="router.push('/dashboard')">
                  <Zap class="w-4 h-4" />
                  <span>Open My Dashboard</span>
                  <ArrowRight class="w-4 h-4" />
                </AppButton>
                <AppButton variant="outline" size="lg" @click="router.push('/matchmaking')">
                  <span>Go to Live Courts</span>
                </AppButton>
              </template>

              <template v-else>
                <AppButton variant="winner" size="lg" @click="router.push('/register')">
                  <UserPlus class="w-4 h-4" />
                  <span>Create Free Account</span>
                </AppButton>

                <AppButton variant="outline" size="lg" @click="router.push('/login')">
                  <LogIn class="w-4 h-4" />
                  <span>Log In</span>
                </AppButton>
              </template>
            </div>

            <!-- Instant Guest Option -->
            <div
              v-if="!authStore.isAuthenticated"
              class="flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-2 pt-1 text-xs sm:text-sm"
            >
              <button
                type="button"
                class="inline-flex items-center gap-1.5 font-bold text-[#14213D] hover:text-[#16A34A] transition-colors"
                @click="handleTryGuest"
              >
                <UserCheck class="w-4 h-4 text-[#16A34A]" />
                <span>Try instantly in Guest Mode</span>
                <ArrowRight class="w-3.5 h-3.5" />
              </button>
              <span class="inline-flex items-center gap-1.5 text-slate-500">
                <CheckCircle2 class="w-4 h-4 text-emerald-500" />
                No setup required
              </span>
            </div>
          </div>

          <!-- Hero Right: Live Pickleball Court Preview Card -->
          <div class="lg:col-span-6">
            <div
              class="relative mx-auto max-w-md lg:max-w-none court-complex-bg rounded-3xl p-4 sm:p-5 shadow-2xl border border-emerald-950/30"
            >
              <!-- Mini Preview Header -->
              <div class="flex items-center justify-between mb-3 px-1">
                <div class="flex items-center gap-2">
                  <span class="text-sm font-extrabold text-white">Court 1</span>
                  <span
                    class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/20 text-[#BEF264] text-[11px] font-bold"
                  >
                    <span class="w-1.5 h-1.5 rounded-full bg-[#BEF264] animate-pulse" />
                    Playing
                  </span>
                </div>
                <span class="text-[11px] font-semibold text-emerald-100/75">
                  Round 3 · Doubles
                </span>
              </div>

              <!-- Painted Mini Pickleball Court -->
              <div class="court-apron rounded-2xl p-3 sm:p-3.5 shadow-inner">
                <div class="flex justify-center mb-1.5">
                  <span
                    class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-black/20 text-white"
                  >
                    <span class="w-2 h-2 rounded-full bg-[#4ADE80]" />
                    Team A
                  </span>
                </div>

                <div class="border-2 border-white/95 rounded-[3px] shadow-md overflow-visible">
                  <!-- Team A Service Boxes -->
                  <div class="court-service-surface grid grid-cols-2 divide-x-2 divide-white/95">
                    <div class="p-2">
                      <div
                        class="rounded-xl bg-white/95 px-2.5 py-2 shadow-sm flex items-center gap-2"
                      >
                        <span
                          class="w-6 h-6 rounded-full bg-[#16A34A] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0"
                        >
                          MP
                        </span>
                        <span class="text-xs font-bold text-slate-900 truncate">Maya P.</span>
                      </div>
                    </div>
                    <div class="p-2">
                      <div
                        class="rounded-xl bg-white/95 px-2.5 py-2 shadow-sm flex items-center gap-2"
                      >
                        <span
                          class="w-6 h-6 rounded-full bg-[#16A34A] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0"
                        >
                          AR
                        </span>
                        <span class="text-xs font-bold text-slate-900 truncate">Alex R.</span>
                      </div>
                    </div>
                  </div>

                  <!-- Top Kitchen -->
                  <div
                    class="court-kitchen-surface border-t-2 border-white/95 h-5 flex items-center justify-center"
                  >
                    <span class="text-[8px] font-extrabold uppercase tracking-[0.26em] text-white/30">
                      Kitchen
                    </span>
                  </div>

                  <!-- Center Net + Pickleball -->
                  <div class="relative h-3.5 flex items-center justify-center z-10">
                    <span
                      class="absolute -left-2 w-2.5 h-2.5 rounded-full bg-slate-900 border-2 border-white/80 z-20"
                    />
                    <span
                      class="absolute -right-2 w-2.5 h-2.5 rounded-full bg-slate-900 border-2 border-white/80 z-20"
                    />
                    <div class="absolute -inset-x-1.5 inset-y-0 flex flex-col justify-center">
                      <div class="h-[3px] bg-white shadow-sm" />
                      <div class="court-net-mesh h-2" />
                    </div>
                    <div
                      class="relative z-20 w-7 h-7 rounded-full bg-[#0F1D33] border-2 border-white flex items-center justify-center shadow-md"
                    >
                      <svg
                        class="w-4 h-4 text-[#BEF264]"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="10" fill="currentColor" />
                        <circle cx="9" cy="8.5" r="1.5" fill="#0F1D33" />
                        <circle cx="15" cy="8.5" r="1.5" fill="#0F1D33" />
                        <circle cx="7.5" cy="13.2" r="1.5" fill="#0F1D33" />
                        <circle cx="12" cy="12.5" r="1.6" fill="#0F1D33" />
                        <circle cx="16.5" cy="13.2" r="1.5" fill="#0F1D33" />
                        <circle cx="10.2" cy="16.8" r="1.4" fill="#0F1D33" />
                        <circle cx="14.2" cy="16.8" r="1.4" fill="#0F1D33" />
                      </svg>
                    </div>
                  </div>

                  <!-- Bottom Kitchen -->
                  <div
                    class="court-kitchen-surface border-b-2 border-white/95 h-5 flex items-center justify-center"
                  >
                    <span class="text-[8px] font-extrabold uppercase tracking-[0.26em] text-white/30">
                      Kitchen
                    </span>
                  </div>

                  <!-- Team B Service Boxes -->
                  <div class="court-service-surface grid grid-cols-2 divide-x-2 divide-white/95">
                    <div class="p-2">
                      <div
                        class="rounded-xl bg-white/95 px-2.5 py-2 shadow-sm flex items-center gap-2"
                      >
                        <span
                          class="w-6 h-6 rounded-full bg-[#14213D] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0"
                        >
                          JB
                        </span>
                        <span class="text-xs font-bold text-slate-900 truncate">Jordan B.</span>
                      </div>
                    </div>
                    <div class="p-2">
                      <div
                        class="rounded-xl bg-white/95 px-2.5 py-2 shadow-sm flex items-center gap-2"
                      >
                        <span
                          class="w-6 h-6 rounded-full bg-[#14213D] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0"
                        >
                          CP
                        </span>
                        <span class="text-xs font-bold text-slate-900 truncate">Chris P.</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div class="flex justify-center mt-1.5">
                  <span
                    class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-black/20 text-white"
                  >
                    <span class="w-2 h-2 rounded-full bg-sky-300" />
                    Team B
                  </span>
                </div>
              </div>

              <!-- Mini Sideline Rack Strip -->
              <div class="mt-3 grid grid-cols-3 gap-2">
                <div class="rounded-xl bg-white/95 px-2.5 py-2 text-center shadow-sm">
                  <p class="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                    Winners
                  </p>
                  <p class="text-xs font-bold text-slate-800 mt-0.5 truncate">Elena · Noah</p>
                </div>
                <div class="rounded-xl bg-white/95 px-2.5 py-2 text-center shadow-sm">
                  <p class="text-[10px] font-extrabold uppercase tracking-wider text-rose-600">
                    Losers
                  </p>
                  <p class="text-xs font-bold text-slate-800 mt-0.5 truncate">Sam · Liam</p>
                </div>
                <div class="rounded-xl bg-white/95 px-2.5 py-2 text-center shadow-sm">
                  <p class="text-[10px] font-extrabold uppercase tracking-wider text-amber-600">
                    Waiting
                  </p>
                  <p class="text-xs font-bold text-slate-800 mt-0.5 truncate">Tessa + 2</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- HOW IT WORKS SECTION -->
      <section class="py-14 sm:py-16 bg-white border-y border-slate-200/80">
        <div class="max-w-6xl mx-auto px-4 sm:px-6">
          <div class="text-center max-w-2xl mx-auto mb-10">
            <span
              class="text-xs font-extrabold uppercase tracking-widest text-[#16A34A]"
            >
              How It Works
            </span>
            <h2 class="text-2xl sm:text-3xl font-black text-[#0F1D33] tracking-tight mt-1.5">
              From paddle stack to first serve in 3 simple steps
            </h2>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div
              v-for="step in steps"
              :key="step.number"
              class="rounded-2xl border border-slate-200/90 bg-[#F8FAFC] p-6 space-y-3"
            >
              <span
                class="w-9 h-9 rounded-xl font-black text-sm inline-flex items-center justify-center"
                :class="step.color"
              >
                {{ step.number }}
              </span>
              <h3 class="text-base font-extrabold text-[#14213D]">{{ step.title }}</h3>
              <p class="text-sm text-slate-600 leading-relaxed">{{ step.description }}</p>
            </div>
          </div>
        </div>
      </section>

      <!-- FEATURES GRID -->
      <section class="py-14 sm:py-16">
        <div class="max-w-6xl mx-auto px-4 sm:px-6">
          <div class="text-center max-w-2xl mx-auto mb-10">
            <span class="text-xs font-extrabold uppercase tracking-widest text-[#2563EB]">
              Built for Organizers
            </span>
            <h2 class="text-2xl sm:text-3xl font-black text-[#0F1D33] tracking-tight mt-1.5">
              Everything you need courtside — nothing you don’t
            </h2>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div
              v-for="feature in features"
              :key="feature.title"
              class="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-sm hover:shadow-md transition-shadow space-y-3"
            >
              <div
                class="w-10 h-10 rounded-xl border flex items-center justify-center"
                :class="feature.accent"
              >
                <component :is="feature.icon" class="w-5 h-5" />
              </div>
              <h3 class="text-sm font-extrabold text-[#14213D]">{{ feature.title }}</h3>
              <p class="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {{ feature.description }}
              </p>
            </div>
          </div>
        </div>
      </section>

      <!-- BOTTOM CTA BANNER -->
      <section class="pb-16 sm:pb-20 px-4 sm:px-6">
        <div
          class="max-w-5xl mx-auto rounded-3xl bg-[#0F1D33] text-white overflow-hidden shadow-xl border border-slate-800"
        >
          <div class="h-1.5 w-full bg-gradient-to-r from-[#16A34A] via-[#BEF264] to-[#2563EB]" />
          <div
            class="p-8 sm:p-12 flex flex-col lg:flex-row items-center justify-between gap-6 text-center lg:text-left"
          >
            <div class="space-y-2 max-w-xl">
              <div
                class="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#BEF264]"
              >
                <Trophy class="w-4 h-4" />
                <span>Ready to Play?</span>
              </div>
              <h2 class="text-2xl sm:text-3xl font-black tracking-tight">
                Start your next pickleball session in seconds.
              </h2>
              <p class="text-sm sm:text-base text-slate-300">
                Sign in to sync your player roster, create a free organizer account, or jump right
                in with Guest Mode.
              </p>
            </div>

            <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <template v-if="authStore.isAuthenticated">
                <AppButton variant="winner" size="lg" @click="router.push('/dashboard')">
                  <span>Go to Dashboard</span>
                  <ArrowRight class="w-4 h-4" />
                </AppButton>
              </template>
              <template v-else>
                <AppButton variant="winner" size="lg" @click="router.push('/register')">
                  <UserPlus class="w-4 h-4" />
                  <span>Get Started</span>
                </AppButton>
                <button
                  type="button"
                  class="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors"
                  @click="router.push('/login')"
                >
                  <LogIn class="w-4 h-4" />
                  <span>Log In</span>
                </button>
              </template>
            </div>
          </div>
        </div>
      </section>
    </main>

    <!-- Minimal Footer -->
    <footer class="border-t border-slate-200 bg-white">
      <div
        class="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500"
      >
        <div class="flex items-center gap-2 font-semibold text-slate-700">
          <Users class="w-4 h-4 text-[#16A34A]" />
          <span>CourtStack · Pickleball Stacking Manager</span>
        </div>
        <div class="flex items-center gap-4 font-semibold">
          <RouterLink to="/login" class="hover:text-[#14213D] transition-colors">
            Log In
          </RouterLink>
          <RouterLink to="/register" class="hover:text-[#14213D] transition-colors">
            Register
          </RouterLink>
        </div>
      </div>
    </footer>
  </div>
</template>
