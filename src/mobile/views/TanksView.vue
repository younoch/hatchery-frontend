<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import { Pencil, Plus } from '@lucide/vue'

import IconButton from '@/shared/components/ui/IconButton.vue'
import Card from '@/shared/components/Card.vue'
import CardList from '@/shared/components/layout/CardList.vue'
import FieldGrid from '@/shared/components/layout/FieldGrid.vue'
import PageBody from '@/shared/components/layout/PageBody.vue'
import StateMessage from '@/shared/components/layout/StateMessage.vue'
import { useAuthStore } from '@/shared/stores/authStore'
import { useTankStore } from '@/shared/stores/tankStore'

const { t } = useI18n()
const router = useRouter()
const auth = useAuthStore()
const tankStore = useTankStore()

const canSee = computed(
  () =>
    auth.canUseOrganization && (auth.hasPermission('tank:create') || auth.hasPermission('tank:write')),
)
const canCreate = computed(() => auth.hasPermission('tank:create'))
const canEdit = computed(() => auth.hasPermission('tank:write'))

function edit(id: string): void {
  void router.push(`/m/manage/tanks/${id}`)
}

// The list comes from the tank cache (inactive tanks included); opening the page asks for a
// fresher one (at most once every 10 minutes, the store enforces it).
onMounted(() => {
  if (canSee.value) void tankStore.refresh()
})
</script>

<template>
  <StateMessage v-if="!canSee">{{ t('manage.noAccess') }}</StateMessage>
  <PageBody v-else>
    <div v-if="canCreate" class="flex justify-end">
      <IconButton variant="secondary" size="sm" :label="t('manage.newTank')"
        @click="router.push('/m/manage/tanks/new')">
        <Plus :size="18" aria-hidden="true" />
      </IconButton>
    </div>
    <CardList :empty="tankStore.tanks.length === 0" empty-key="manage.noTanks">
      <li v-for="tank in tankStore.tanks" :key="tank.id">
        <Card>
          <FieldGrid :cols="1" class="gap-s-2">
            <div class="flex items-start justify-between gap-s-2">
              <div class="min-w-[0]">
                <p class="text-body font-semibold text-foreground [overflow-wrap:anywhere]">
                  {{ tank.name }}
                </p>
                <p v-if="!tank.isActive" class="text-caption font-medium text-sync-failed">
                  {{ t('manage.inactive') }}
                </p>
              </div>
              <IconButton v-if="canEdit" variant="secondary" size="sm" :label="t('manage.edit')"
                @click="edit(tank.id)">
                <Pencil :size="18" aria-hidden="true" />
              </IconButton>
            </div>
          </FieldGrid>
        </Card>
      </li>
    </CardList>
  </PageBody>
</template>