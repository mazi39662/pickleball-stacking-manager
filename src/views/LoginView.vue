<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight, LogIn, UserCheck } from 'lucide-vue-next'
import AppCard from '@/components/common/AppCard.vue'
import AppButton from '@/components/common/AppButton.vue'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import { validateEmail, validatePassword } from '@/utils/validators'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const toast = useToast()

const email = ref('')
const password = ref('')
const formError = ref('')

async function handleLogin() {
  formError.value = ''
  const emailCheck = validateEmail(email.value)
  if (!emailCheck.valid) {
    formError.value = emailCheck.error || ''
    return
  }
  const passCheck = validatePassword(password.value)
  if (!passCheck.valid) {
    formError.value = passCheck.error || ''
    return
  }

  try {
    await authStore.login(email.value, password.value)
    toast.success('Welcome back!', 'You are signed in.')
    const redirect = (route.query.redirect as string) || '/dashboard'
    router.push(redirect)
  } catch (err) {
    formError.value = (err as Error).message || 'Login failed.'
  }
}

function handleGuestMode() {
  authStore.continueAsGuest()
  toast.info('Guest Mode active', 'Sessions are saved temporarily in this browser.')
  router.push('/dashboard')
}
</script>

<template>
  <AppCard class="p-6 sm:p-7">
    <div class="mb-6">
      <h2 class="text-xl sm:text-2xl font-extrabold text-[#14213D]">Sign in to CourtStack</h2>
      <p class="text-sm text-slate-500 mt-1">
        Access your saved players, stacking sessions, and match history.
      </p>
    </div>

    <form class="space-y-4" @submit.prevent="handleLogin">
      <div
        v-if="formError"
        class="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-[#DC2626]"
      >
        {{ formError }}
      </div>

      <div>
        <label for="login-email" class="block text-sm font-semibold text-slate-700 mb-1.5">
          Email Address
        </label>
        <input
          id="login-email"
          v-model="email"
          type="email"
          autocomplete="email"
          placeholder="organizer@example.com"
          class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D]"
        />
      </div>

      <div>
        <label for="login-password" class="block text-sm font-semibold text-slate-700 mb-1.5">
          Password
        </label>
        <input
          id="login-password"
          v-model="password"
          type="password"
          autocomplete="current-password"
          placeholder="Enter your password"
          class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D]"
        />
      </div>

      <AppButton type="submit" variant="primary" size="lg" full-width :loading="authStore.loading">
        <LogIn class="w-4 h-4" />
        <span>Log In</span>
      </AppButton>
    </form>

    <div class="my-5 flex items-center gap-3">
      <div class="h-px bg-slate-200 flex-1" />
      <span class="text-xs font-semibold text-slate-400 uppercase">or</span>
      <div class="h-px bg-slate-200 flex-1" />
    </div>

    <AppButton variant="outline" size="lg" full-width @click="handleGuestMode">
      <UserCheck class="w-4 h-4 text-[#16A34A]" />
      <span>Continue as Guest</span>
      <ArrowRight class="w-4 h-4 ml-auto text-slate-400" />
    </AppButton>
    <p class="text-[11px] text-center text-slate-400 mt-2">
      Run a full stacking session immediately without registering.
    </p>

    <p class="text-sm text-center text-slate-600 mt-6">
      Don’t have an account?
      <RouterLink to="/register" class="font-bold text-[#14213D] hover:underline">
        Create one
      </RouterLink>
    </p>
  </AppCard>
</template>
