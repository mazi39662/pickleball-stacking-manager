<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, UserCheck, UserPlus } from 'lucide-vue-next'
import AppCard from '@/components/common/AppCard.vue'
import AppButton from '@/components/common/AppButton.vue'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import { validateEmail, validatePassword, validateUsername } from '@/utils/validators'

const router = useRouter()
const authStore = useAuthStore()
const toast = useToast()

const username = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const formError = ref('')

async function handleRegister() {
  formError.value = ''
  const uCheck = validateUsername(username.value)
  if (!uCheck.valid) {
    formError.value = uCheck.error || ''
    return
  }
  const eCheck = validateEmail(email.value)
  if (!eCheck.valid) {
    formError.value = eCheck.error || ''
    return
  }
  const pCheck = validatePassword(password.value)
  if (!pCheck.valid) {
    formError.value = pCheck.error || ''
    return
  }
  if (password.value !== confirmPassword.value) {
    formError.value = 'Passwords do not match.'
    return
  }

  try {
    await authStore.register(username.value, email.value, password.value)
    toast.success('Account created!', 'Welcome to CourtStack.')
    router.push('/dashboard')
  } catch (err) {
    formError.value = (err as Error).message || 'Registration failed.'
  }
}

function handleGuestMode() {
  authStore.continueAsGuest()
  router.push('/dashboard')
}
</script>

<template>
  <AppCard class="p-6 sm:p-7">
    <div class="mb-6">
      <h2 class="text-xl sm:text-2xl font-extrabold text-[#14213D]">Create Organizer Account</h2>
      <p class="text-sm text-slate-500 mt-1">
        Save player rosters, stacking sessions, and lifetime stats across devices.
      </p>
    </div>

    <form class="space-y-4" @submit.prevent="handleRegister">
      <div
        v-if="formError"
        class="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-[#DC2626]"
      >
        {{ formError }}
      </div>

      <div>
        <label for="reg-name" class="block text-sm font-semibold text-slate-700 mb-1.5">
          Organizer Name
        </label>
        <input
          id="reg-name"
          v-model="username"
          type="text"
          autocomplete="name"
          placeholder="e.g., Coach Alex"
          class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D]"
        />
      </div>

      <div>
        <label for="reg-email" class="block text-sm font-semibold text-slate-700 mb-1.5">
          Email Address
        </label>
        <input
          id="reg-email"
          v-model="email"
          type="email"
          autocomplete="email"
          placeholder="organizer@example.com"
          class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D]"
        />
      </div>

      <div>
        <label for="reg-password" class="block text-sm font-semibold text-slate-700 mb-1.5">
          Password
        </label>
        <input
          id="reg-password"
          v-model="password"
          type="password"
          autocomplete="new-password"
          placeholder="At least 6 characters"
          class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D]"
        />
      </div>

      <div>
        <label for="reg-confirm" class="block text-sm font-semibold text-slate-700 mb-1.5">
          Confirm Password
        </label>
        <input
          id="reg-confirm"
          v-model="confirmPassword"
          type="password"
          autocomplete="new-password"
          placeholder="Re-enter password"
          class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D]"
        />
      </div>

      <AppButton type="submit" variant="primary" size="lg" full-width :loading="authStore.loading">
        <UserPlus class="w-4 h-4" />
        <span>Create Account</span>
      </AppButton>
    </form>

    <div class="my-5 flex items-center gap-3">
      <div class="h-px bg-slate-200 flex-1" />
      <span class="text-xs font-semibold text-slate-400 uppercase">or</span>
      <div class="h-px bg-slate-200 flex-1" />
    </div>

    <AppButton variant="outline" size="md" full-width @click="handleGuestMode">
      <UserCheck class="w-4 h-4 text-[#16A34A]" />
      <span>Continue in Guest Mode</span>
      <ArrowRight class="w-4 h-4 ml-auto text-slate-400" />
    </AppButton>

    <p class="text-sm text-center text-slate-600 mt-6">
      Already have an account?
      <RouterLink to="/login" class="font-bold text-[#14213D] hover:underline">
        Sign in
      </RouterLink>
    </p>
  </AppCard>
</template>
