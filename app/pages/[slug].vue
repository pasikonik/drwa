<template>
  <div class="site">
    <DrwaNav />

    <!-- padding-bottom: 0 — formularz ma stać tuż pod opisem, jego sekcja ma własny odstęp. -->
    <main id="main-content" class="container section" style="padding-top: var(--space-6); padding-bottom: 0">
      <header class="article-head io">
        <h1>{{ page.title }}</h1>
        <p v-if="page.subtitle" class="lp-sub">{{ page.subtitle }}</p>
      </header>

      <div v-if="videoId" class="kvideo lp-media io">
        <iframe
          :src="`https://www.youtube-nocookie.com/embed/${videoId}?rel=0`"
          :title="`Wideo: ${page.title}`"
          loading="lazy"
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerpolicy="strict-origin-when-cross-origin"
          allowfullscreen
        />
      </div>
      <figure v-else-if="page.image" class="article-hero io">
        <DrwaImg :src="page.image" :alt="page.title" preset="hero" priority />
      </figure>

      <div v-if="page.body" class="prose io" v-html="page.body" />
    </main>

    <!-- `|| undefined`: Directus oddaje wyczyszczone pole jako null, a null nie włącza domyślnego tekstu. -->
    <DrwaNewsletter
      :page="page.slug"
      :note="page.form_note || undefined"
      :button="page.button_label || undefined"
      :success="page.success_message || undefined"
    />

    <DrwaFooter />
  </div>
</template>

<script setup lang="ts">
import { youtubeId } from '~/utils/youtube'

const route = useRoute()
const { data, error: loadError } = await useLandingPage(String(route.params.slug))

failIfLoadError(loadError)
const page = data.value
if (!page) {
  throw createError({ statusCode: 404, statusMessage: 'Strona nie znaleziona', fatal: true })
}

const videoId = youtubeId(page.video_url)
const { assetUrl } = useDirectus()

useHead({ title: `${page.title} — DRWA` })
useSeoMeta({
  description: page.subtitle ?? undefined,
  ogTitle: page.title,
  ogDescription: page.subtitle ?? undefined,
  // og:image w JPG: Facebook i komunikatory nie czytają AVIF.
  ogImage: assetUrl(page.image, { format: 'jpg', width: 1200 }) ?? undefined,
})

useScrollReveal()
</script>
