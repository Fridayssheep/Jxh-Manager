<script setup lang="ts">
import { computed } from 'vue'
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock3,
  History,
  RotateCcw,
  ShieldCheck,
  UserRound,
  XCircle,
} from '@lucide/vue'

import type {
  JoinDecision,
  JoinRequest,
  JoinRequestPolicy,
  JoinRequestPolicyPatch,
} from '@/api/types'
import ResourceState from '@/components/feedback/ResourceState.vue'

const props = defineProps<{
  request: JoinRequest | null
  decisions: JoinDecision[]
  policy: JoinRequestPolicy | null
  loading: boolean
  policyBusy?: boolean
  retryBusy?: boolean
  decisionBusy?: boolean
  canDecide: boolean
  canManagePolicy: boolean
}>()

const emit = defineEmits<{
  approve: []
  reject: []
  retry: []
  policyChange: [patch: JoinRequestPolicyPatch]
}>()

const decisionLabels = {
  pending: '待处理',
  processing: '处理中',
  approved: '已批准',
  rejected: '已拒绝',
  external_processed: '外部已处理',
  unknown: '结果未知',
}

const aiLabels = {
  pending: '等待解析',
  running: '正在解析',
  succeeded: '解析完成',
  failed: '解析失败',
  skipped: '未解析',
}

const rosterStatusLabels = {
  not_configured: '未配置',
  matched: '学号已命中',
  not_found: '学号未命中',
  major_mismatch: '专业不一致',
  unavailable: '名单不可用',
}

const rosterNameStatusLabels = {
  not_checked: '未校验',
  matched: '一致',
  mismatch: '不一致',
  missing: '名单缺少姓名',
}

const timeFormatter = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

const canAct = computed(
  () =>
    props.canDecide &&
    props.request?.decision_status === 'pending' &&
    !props.retryBusy &&
    !props.decisionBusy,
)

const retryVisible = computed(() => {
  const request = props.request
  if (!request || request.decision_status !== 'pending') return false
  return (
    request.ai_parse.status === 'failed' ||
    request.retry.review_paused ||
    request.retry.ai_parse_retries > 0 ||
    request.retry.review_retries > 0 ||
    request.retry.ai_parse_retry_after !== null ||
    request.retry.review_retry_after !== null
  )
})

const retryLimitText = computed(() =>
  props.policy ? `（上限 ${props.policy.ai_retry_max_attempts} 次）` : '',
)

const retryStateLabel = computed(() => {
  const request = props.request
  if (!request) return ''
  if (request.retry.review_paused) return '自动审核已暂停'
  if (request.retry.ai_parse_retry_after || request.retry.review_retry_after) return '等待自动重试'
  if (request.retryable) return '可手动重试'
  return '自动重试'
})

const parseRetryExhausted = computed(() => {
  const request = props.request
  return !!request && request.ai_parse.status === 'failed' && !request.retry.ai_parse_retry_after
})

function changeRetryMax(event: Event): void {
  const input = event.target as HTMLInputElement
  const parsed = Number.parseInt(input.value, 10)
  if (!props.policy) return
  input.value = String(props.policy.ai_retry_max_attempts)
  if (!Number.isFinite(parsed)) return
  const next = Math.min(10, Math.max(1, parsed))
  if (next === props.policy.ai_retry_max_attempts) return
  emit('policyChange', { ai_retry_max_attempts: next })
}
</script>

<template>
  <aside class="request-detail" aria-label="申请详情">
    <ResourceState v-if="loading" state="loading" title="正在读取申请详情" />
    <div v-else-if="!request" class="detail-placeholder">
      <UserRound :size="24" aria-hidden="true" />
      <strong>选择一条申请查看详情</strong>
    </div>

    <template v-else>
      <header class="detail-header">
        <div>
          <span class="eyebrow">{{ request.group.name }}</span>
          <h2>{{ request.applicant_nickname || '未提供昵称' }}</h2>
          <span class="mono">QQ {{ request.applicant_qq }}</span>
        </div>
        <span :class="['status-badge', `status-badge--${request.decision_status}`]">
          {{ decisionLabels[request.decision_status] ?? request.decision_status }}
        </span>
      </header>

      <section class="detail-section verification-section">
        <header>
          <h3>申请验证消息</h3>
          <span class="mono">{{ timeFormatter.format(new Date(request.requested_at)) }}</span>
        </header>
        <blockquote>{{ request.verification_message || '申请人未填写验证消息。' }}</blockquote>
        <p v-if="request.comment">NapCat 备注：{{ request.comment }}</p>
      </section>

      <section class="detail-section ai-section">
        <header>
          <div class="section-title">
            <Bot :size="17" aria-hidden="true" />
            <h3>AI 提取信息</h3>
          </div>
          <span :class="['ai-status', `ai-status--${request.ai_parse.status}`]">
            {{ aiLabels[request.ai_parse.status] ?? request.ai_parse.status }}
          </span>
        </header>
        <div v-if="request.ai_parse.fields" class="ai-fields">
          <div>
            <span>学号</span
            ><strong class="mono">{{ request.ai_parse.fields.student_id || '未提取' }}</strong>
          </div>
          <div>
            <span>姓名</span><strong>{{ request.ai_parse.fields.name || '未提取' }}</strong>
          </div>
          <div>
            <span>专业</span><strong>{{ request.ai_parse.fields.major || '未提取' }}</strong>
          </div>
        </div>
        <div
          v-if="request.ai_parse.fields"
          :class="[
            'validation-state',
            request.ai_parse.fields.valid ? 'validation-state--valid' : 'validation-state--invalid',
          ]"
        >
          <CheckCircle2 v-if="request.ai_parse.fields.valid" :size="16" aria-hidden="true" />
          <AlertTriangle v-else :size="16" aria-hidden="true" />
          <span>{{
            request.ai_parse.fields.valid
              ? '字段完整且格式有效'
              : request.ai_parse.fields.validation_errors.join('；')
          }}</span>
        </div>
        <p v-else class="ai-empty">当前没有可展示的结构化字段。</p>
      </section>

      <section v-if="retryVisible" class="detail-section retry-section">
        <header>
          <div class="section-title">
            <RotateCcw :size="17" aria-hidden="true" />
            <h3>AI 自动重试</h3>
          </div>
          <span
            :class="[
              'retry-state',
              request.retry.review_paused ? 'retry-state--paused' : 'retry-state--waiting',
            ]"
          >
            {{ retryStateLabel }}
          </span>
        </header>
        <div class="retry-summary">
          <p v-if="request.ai_parse.status === 'failed'">
            AI 解析失败，已自动重试 {{ request.retry.ai_parse_retries }} 次{{ retryLimitText }}。
          </p>
          <p v-if="parseRetryExhausted">解析自动重试已用尽或未开启，等待人工处理或手动重试。</p>
          <p v-if="request.retry.ai_parse_retry_after">
            解析重试计划：{{ timeFormatter.format(new Date(request.retry.ai_parse_retry_after)) }}
          </p>
          <p v-if="request.retry.review_retries > 0">
            自动审核已重试 {{ request.retry.review_retries }} 次{{ retryLimitText }}。
          </p>
          <p v-if="request.retry.review_retry_after">
            审核重试计划：{{ timeFormatter.format(new Date(request.retry.review_retry_after)) }}
          </p>
          <p v-if="request.retry.review_paused">
            自动重试预算已用尽或开关已关闭，等待人工处理或手动重试。
          </p>
        </div>
        <button
          v-if="canDecide && request.retryable"
          data-test="retry-request"
          class="retry-button"
          type="button"
          :disabled="retryBusy || decisionBusy"
          @click="emit('retry')"
        >
          <RotateCcw :size="16" aria-hidden="true" />{{ retryBusy ? '正在重试' : '立即重试' }}
        </button>
      </section>

      <section v-if="request.automatic_review" class="detail-section review-section">
        <header>
          <div class="section-title">
            <ShieldCheck :size="17" aria-hidden="true" />
            <h3>自动审核 v{{ request.automatic_review.rule_version }}</h3>
          </div>
          <span :class="['review-outcome', `review-outcome--${request.automatic_review.outcome}`]">
            {{
              request.automatic_review.outcome === 'passed'
                ? '校验通过'
                : request.automatic_review.outcome === 'rejected'
                  ? '未通过'
                  : '等待依赖'
            }}
          </span>
        </header>
        <div class="review-checks">
          <div>
            <span>长度</span
            ><strong
              >{{ request.automatic_review.student_id.actual_length }} /
              {{ request.automatic_review.student_id.expected_length }} 位</strong
            >
          </div>
          <div>
            <span>纯数字</span
            ><strong>{{ request.automatic_review.student_id.numeric ? '通过' : '失败' }}</strong>
          </div>
          <div>
            <span>入学年份</span
            ><strong
              >{{ request.automatic_review.student_id.enrollment_year || '—' }} /
              {{ request.automatic_review.student_id.expected_year }}</strong
            >
          </div>
          <div>
            <span>专业代码</span
            ><strong class="mono">{{
              request.automatic_review.student_id.major_code || '—'
            }}</strong>
          </div>
          <div>
            <span>名单学号</span
            ><strong>{{
              rosterStatusLabels[request.automatic_review.roster.status] ??
              request.automatic_review.roster.status
            }}</strong>
          </div>
          <div>
            <span>名单姓名</span
            ><strong>{{
              request.automatic_review.roster.name_status
                ? (rosterNameStatusLabels[request.automatic_review.roster.name_status] ??
                  request.automatic_review.roster.name_status)
                : '旧版未校验'
            }}</strong>
          </div>
          <div>
            <span>证据样本</span
            ><strong>{{ request.automatic_review.evidence?.total_samples ?? 0 }} 条</strong>
          </div>
        </div>
        <div v-if="request.automatic_review.judgement" class="judge-result">
          <Bot :size="15" aria-hidden="true" />
          <div>
            <strong
              >{{ request.automatic_review.judgement.decision }} ·
              {{ request.automatic_review.judgement.confidence }}</strong
            >
            <p>{{ request.automatic_review.judgement.reason }}</p>
            <p
              v-if="request.automatic_review.judgement.assessments?.length"
              class="judgement-counts"
            >
              匹配 {{ request.automatic_review.judgement.matching_samples ?? 0 }} · 冲突
              {{ request.automatic_review.judgement.conflicting_samples ?? 0 }} · 不确定
              {{ request.automatic_review.judgement.uncertain_samples ?? 0 }}
            </p>
          </div>
        </div>
        <p class="review-reason">{{ request.automatic_review.reason }}</p>
      </section>

      <section v-if="policy" class="detail-section policy-section">
        <header>
          <div class="section-title">
            <ShieldCheck :size="17" aria-hidden="true" />
            <h3>自动处理策略</h3>
          </div>
        </header>
        <div class="policy-options">
          <label class="policy-row">
            <span class="policy-copy">
              <strong>自动批准</strong>
            </span>
            <span class="policy-switch">
              <input
                type="checkbox"
                data-test="policy-enabled"
                :checked="policy.enabled"
                :disabled="!canManagePolicy || policyBusy"
                :aria-label="`自动批准：${policy.enabled ? '已启用' : '已停用'}`"
                @change="
                  emit('policyChange', { enabled: ($event.target as HTMLInputElement).checked })
                "
              />
              <span aria-hidden="true" />
              <b>{{ policy.enabled ? '已启用' : '已停用' }}</b>
            </span>
          </label>
          <label class="policy-row">
            <span class="policy-copy">
              <strong>自动拒绝</strong>
            </span>
            <span class="policy-switch">
              <input
                type="checkbox"
                data-test="policy-auto-reject"
                :checked="policy.auto_reject"
                :disabled="!canManagePolicy || policyBusy"
                :aria-label="`自动拒绝：${policy.auto_reject ? '已启用' : '已停用'}`"
                @change="
                  emit('policyChange', { auto_reject: ($event.target as HTMLInputElement).checked })
                "
              />
              <span aria-hidden="true" />
              <b>{{ policy.auto_reject ? '已启用' : '已停用' }}</b>
            </span>
          </label>
          <label class="policy-row">
            <span class="policy-copy">
              <strong>AI 自动重试</strong>
              <small
                >AI
                解析或自动审核失败后按间隔自动重试，服务恢复后无需人工介入。开启时会重置本群挂起申请的重试预算。</small
              >
            </span>
            <span class="policy-switch">
              <input
                type="checkbox"
                data-test="policy-ai-retry"
                :checked="policy.ai_retry_enabled"
                :disabled="!canManagePolicy || policyBusy"
                :aria-label="`AI 自动重试：${policy.ai_retry_enabled ? '已启用' : '已停用'}`"
                @change="
                  emit('policyChange', {
                    ai_retry_enabled: ($event.target as HTMLInputElement).checked,
                  })
                "
              />
              <span aria-hidden="true" />
              <b>{{ policy.ai_retry_enabled ? '已启用' : '已停用' }}</b>
            </span>
          </label>
          <label class="policy-row">
            <span class="policy-copy">
              <strong>自动重试次数</strong>
              <small
                >重试轮次上限，不含首次尝试；每轮解析内部仍会多次尝试。超过上限后暂停并等待人工处理或手动重试。</small
              >
            </span>
            <span class="policy-number">
              <input
                type="number"
                min="1"
                max="10"
                step="1"
                inputmode="numeric"
                data-test="policy-ai-retry-max"
                :value="policy.ai_retry_max_attempts"
                :disabled="!canManagePolicy || policyBusy || !policy.ai_retry_enabled"
                :aria-label="`AI 自动重试次数上限，当前 ${policy.ai_retry_max_attempts} 次`"
                @change="changeRetryMax"
              />
              <b>次</b>
            </span>
          </label>
        </div>
      </section>

      <section class="detail-section timeline-section">
        <header>
          <div class="section-title">
            <History :size="17" aria-hidden="true" />
            <h3>历史记录</h3>
          </div>
          <span>{{ decisions.length }} 条记录</span>
        </header>
        <div v-if="decisions.length" class="timeline">
          <article v-for="decision in decisions" :key="decision.decision_id">
            <CheckCircle2 v-if="decision.status === 'confirmed'" :size="16" aria-hidden="true" />
            <XCircle v-else-if="decision.status === 'failed'" :size="16" aria-hidden="true" />
            <Clock3 v-else :size="16" aria-hidden="true" />
            <div>
              <strong
                >{{ decision.action === 'approve' ? '批准' : '拒绝' }} ·
                {{ decision.status }}</strong
              >
              <span>{{ decision.actor?.display_name || '系统' }} · {{ decision.source }}</span>
              <p v-if="decision.reason">{{ decision.reason }}</p>
              <p v-if="decision.review_snapshot?.judgement">
                AI：{{ decision.review_snapshot.judgement.decision }} ·
                {{ decision.review_snapshot.judgement.confidence }}
              </p>
            </div>
            <time class="mono">{{ timeFormatter.format(new Date(decision.started_at)) }}</time>
          </article>
        </div>
        <p v-else class="timeline-empty">没有历史记录</p>
      </section>

      <footer v-if="canDecide" class="decision-actions">
        <span v-if="!canAct">当前状态不能再次处理。</span>
        <button
          data-test="reject-request"
          class="reject-button"
          type="button"
          :disabled="!canAct"
          @click="emit('reject')"
        >
          <XCircle :size="17" aria-hidden="true" />拒绝申请
        </button>
        <button
          data-test="approve-request"
          class="approve-button"
          type="button"
          :disabled="!canAct"
          @click="emit('approve')"
        >
          <CheckCircle2 :size="17" aria-hidden="true" />批准入群
        </button>
      </footer>
    </template>
  </aside>
</template>

<style scoped>
.request-detail {
  min-width: 0;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
}

.detail-placeholder {
  display: grid;
  min-height: 420px;
  place-items: center;
  align-content: center;
  gap: 7px;
  padding: 32px;
  color: var(--color-text-secondary);
  text-align: center;
}

.detail-placeholder strong {
  color: var(--color-text-primary);
}

.detail-placeholder span {
  max-width: 340px;
  font-size: 12px;
}

.detail-header,
.detail-section,
.decision-actions {
  padding: 16px 18px;
}

.detail-header,
.detail-section > header,
.policy-switch,
.decision-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.eyebrow,
.detail-header .mono,
.detail-section header > span,
.timeline-empty,
.ai-empty {
  color: var(--color-text-secondary);
  font-size: 11px;
}

.detail-header h2 {
  font-size: 18px;
  line-height: 25px;
}

.status-badge,
.ai-status {
  padding: 3px 7px;
  color: var(--color-unknown);
  font-size: 10px;
  background: var(--color-unknown-surface);
  border-radius: 8px;
}

.status-badge--pending,
.status-badge--processing {
  color: var(--color-warning);
  background: var(--color-warning-surface);
}

.status-badge--approved {
  color: var(--color-success);
  background: var(--color-success-surface);
}

.status-badge--rejected {
  color: var(--color-danger);
  background: var(--color-danger-surface);
}

.detail-section {
  border-top: 1px solid var(--color-border);
}

.detail-section h3 {
  font-size: 14px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--color-brand-ink);
}

blockquote {
  margin: 12px 0 0;
  padding: 11px 12px;
  font-size: 13px;
  line-height: 21px;
  white-space: pre-wrap;
  background: var(--color-surface-subtle);
  border-left: 3px solid var(--color-brand-border);
}

.verification-section > p,
.policy-section > p {
  margin-top: 8px;
  color: var(--color-text-secondary);
  font-size: 11px;
}

.policy-options {
  display: grid;
  margin-top: 10px;
  border-top: 1px solid var(--color-border);
}

.policy-row {
  display: flex;
  min-height: 58px;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  border-bottom: 1px solid var(--color-border);
}

.policy-row:last-child {
  border-bottom: 0;
}

.policy-copy {
  display: grid;
  min-width: 0;
}

.policy-copy strong {
  font-size: 12px;
}

.policy-copy small {
  color: var(--color-text-secondary);
  font-size: 10px;
}

.ai-status--succeeded {
  color: var(--color-success);
  background: var(--color-success-surface);
}

.ai-status--failed {
  color: var(--color-danger);
  background: var(--color-danger-surface);
}

.ai-fields {
  display: grid;
  grid-template-columns: 1fr 0.8fr 1.4fr;
  gap: 1px;
  margin-top: 12px;
  overflow: hidden;
  background: var(--color-border);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
}

.ai-fields div {
  display: grid;
  min-width: 0;
  padding: 9px 10px;
  background: var(--color-surface);
}

.ai-fields span {
  color: var(--color-text-secondary);
  font-size: 10px;
}

.ai-fields strong {
  overflow: hidden;
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.validation-state {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  font-size: 11px;
}

.validation-state--valid {
  color: var(--color-success);
}
.validation-state--invalid {
  color: var(--color-danger);
}

.review-outcome {
  padding: 3px 7px;
  color: var(--color-unknown);
  font-size: 10px;
  background: var(--color-unknown-surface);
  border-radius: 4px;
}

.review-outcome--passed {
  color: var(--color-success);
  background: var(--color-success-surface);
}
.review-outcome--rejected {
  color: var(--color-danger);
  background: var(--color-danger-surface);
}

.review-checks {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1px;
  margin-top: 11px;
  background: var(--color-border);
}

.review-checks div {
  display: grid;
  min-width: 0;
  gap: 3px;
  padding: 8px;
  background: var(--color-surface);
}

.review-checks span {
  color: var(--color-text-secondary);
  font-size: 10px;
}
.review-checks strong {
  overflow-wrap: anywhere;
  font-size: 11px;
}

.judge-result {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr);
  gap: 8px;
  margin-top: 10px;
  padding: 9px;
  color: var(--color-info);
  background: var(--color-info-surface);
}

.judge-result strong,
.judge-result p,
.review-reason {
  margin: 0;
  font-size: 11px;
}
.judge-result p {
  margin-top: 2px;
}
.judge-result .judgement-counts {
  color: var(--color-text-secondary);
  font-size: 10px;
}
.review-reason {
  margin-top: 9px;
  color: var(--color-text-secondary);
}

.retry-state {
  padding: 3px 7px;
  color: var(--color-warning);
  font-size: 10px;
  background: var(--color-warning-surface);
  border-radius: 4px;
}

.retry-state--paused {
  color: var(--color-danger);
  background: var(--color-danger-surface);
}

.retry-summary {
  display: grid;
  gap: 4px;
  margin-top: 10px;
  color: var(--color-text-secondary);
  font-size: 11px;
}

.retry-summary p {
  margin: 0;
}

.retry-button {
  display: flex;
  height: 34px;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  padding: 0 11px;
  color: var(--color-brand-action);
  font-size: 12px;
  font-weight: 600;
  background: var(--color-surface);
  border: 1px solid var(--color-brand-border);
  border-radius: var(--radius-control);
}

.retry-button:disabled {
  opacity: 0.56;
}

.policy-number {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
}

.policy-number input {
  width: 52px;
  height: 26px;
  padding: 0 6px;
  text-align: center;
  background: var(--color-surface-subtle);
  border: 1px solid var(--color-border);
  border-radius: 5px;
}

.policy-number input:focus-visible {
  outline: 2px solid var(--color-brand-action);
  outline-offset: 1px;
}

.policy-switch {
  position: relative;
  justify-content: flex-end;
  cursor: pointer;
}

.policy-switch input {
  position: absolute;
  z-index: 1;
  left: 0;
  width: 34px;
  height: 19px;
  margin: 0;
  cursor: inherit;
  opacity: 0;
}

.policy-switch > span {
  position: relative;
  width: 34px;
  height: 19px;
  background: var(--color-border-strong);
  border-radius: 10px;
}

.policy-switch > span::after {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 13px;
  height: 13px;
  content: '';
  background: white;
  border-radius: 50%;
}

.policy-switch input:checked + span {
  background: var(--color-brand-action);
}

.policy-switch input:checked + span::after {
  transform: translateX(15px);
}

.policy-switch input:focus-visible + span {
  box-shadow: var(--focus-ring);
}

.policy-switch b {
  font-size: 11px;
}

.timeline {
  display: grid;
  margin-top: 10px;
}

.timeline article {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr) auto;
  gap: 8px;
  padding: 9px 0;
  color: var(--color-unknown);
  border-bottom: 1px solid var(--color-border);
}

.timeline article:last-child {
  border-bottom: 0;
}

.timeline article > div {
  display: grid;
}

.timeline strong {
  color: var(--color-text-primary);
  font-size: 12px;
}

.timeline span,
.timeline p,
.timeline time {
  color: var(--color-text-secondary);
  font-size: 10px;
}

.decision-actions {
  justify-content: flex-end;
  min-height: 64px;
  border-top: 1px solid var(--color-border);
}

.decision-actions > span {
  margin-right: auto;
  color: var(--color-text-secondary);
  font-size: 11px;
}

.decision-actions button {
  display: flex;
  height: 38px;
  align-items: center;
  gap: 7px;
  padding: 0 12px;
  font-weight: 600;
  border-radius: var(--radius-control);
}

.reject-button {
  color: var(--color-danger);
  background: var(--color-surface);
  border: 1px solid var(--color-danger);
}

.approve-button {
  color: white;
  background: var(--color-success);
  border: 1px solid var(--color-success);
}

@media (max-width: 620px) {
  .detail-header,
  .detail-section,
  .decision-actions {
    padding: 14px;
  }

  .ai-fields {
    grid-template-columns: 1fr;
  }

  .review-checks {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .decision-actions {
    align-items: stretch;
    flex-direction: column;
  }

  .decision-actions > span {
    margin-right: 0;
  }

  .decision-actions button {
    justify-content: center;
  }
}
</style>
