<template>
  <section class="section container">
    <div class="news io" id="newsletter">
      <template v-if="!page">
        <span class="eyebrow eyebrow--ondark">Newsletter</span>
        <h2>Kurier Ciesielski</h2>
        <p>Raz na dwa tygodnie: aktualności ciesielskie i materiały edukacyjne, inspiracje i historie z naszej stolarni.</p>
      </template>
      <p v-else-if="note" class="news__note">{{ note }}</p>
      <p v-if="sent" class="news__sent">{{ success }}</p>
      <form v-else class="news__form" @submit.prevent="submit">
        <!-- Na stronach zapisu imię jest wymagane: służy do personalizacji maili. -->
        <input
          v-model="name"
          type="text"
          autocomplete="given-name"
          maxlength="100"
          placeholder="Imię"
          aria-label="Imię"
          :required="Boolean(page)"
          :disabled="loading"
        />
        <input
          v-model="email"
          type="email"
          required
          placeholder="twój@email.pl"
          aria-label="E-mail"
          :disabled="loading"
        />
        <button type="submit" class="btn btn--accent btn--md" :disabled="loading">
          {{ loading ? 'Zapisuję…' : button }}
        </button>
      </form>
      <p v-if="error" class="news__error">{{ error }}</p>
    </div>
  </section>
</template>

<script setup>
const props = defineProps({
  // Slug strony zapisu: serwer bierze z niej grupę MailerLite. Bez niego = newsletter.
  page: { type: String, default: undefined },
  note: { type: String, default: undefined },
  button: { type: String, default: 'Zapisz się' },
  success: {
    type: String,
    default: 'Dziękujemy! Na Twoją skrzynkę przyjdzie mail z potwierdzeniem zapisu — do zobaczenia na budowie!',
  },
})

const name = ref('')
const email = ref('')
const sent = ref(false)
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  loading.value = true
  try {
    await $fetch('/api/newsletter', { method: 'POST', body: { email: email.value, name: name.value, page: props.page } })
    sent.value = true
  } catch (e) {
    error.value = e?.data?.message ?? 'Coś poszło nie tak. Spróbuj ponownie.'
  } finally {
    loading.value = false
  }
}
</script>
