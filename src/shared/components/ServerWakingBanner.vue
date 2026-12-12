<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import NoticeBanner from '@/shared/components/layout/NoticeBanner.vue'
import { serverWaking } from '@/shared/api/serverStatus'

// Shows while a request waits for a server that may be asleep (Step 30); it goes away when the
// request ends.
const { t } = useI18n()
</script>

<template>
  <NoticeBanner v-if="serverWaking">{{ t('network.serverWaking') }}</NoticeBanner>
</template>