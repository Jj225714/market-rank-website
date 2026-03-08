<template>
  <div class="page-container">
    <div class="page-header">
      <h1>关键词排行</h1>
    </div>

    <div class="filter-bar">
      <el-radio-group v-model="dateRange" @change="handleDateRangeChange">
        <el-radio-button label="day">按日</el-radio-button>
        <el-radio-button label="month">按月</el-radio-button>
        <el-radio-button label="year">按年</el-radio-button>
      </el-radio-group>

      <el-date-picker
        v-if="dateRange === 'day'"
        v-model="date"
        type="date"
        placeholder="选择日期"
        format="YYYY-MM-DD"
        value-format="YYYY-MM-DD"
        @change="loadData"
      />

      <el-date-picker
        v-if="dateRange === 'month'"
        v-model="month"
        type="month"
        placeholder="选择月份"
        format="YYYY-MM"
        value-format="YYYY-MM"
        @change="loadData"
      />

      <el-date-picker
        v-if="dateRange === 'year'"
        v-model="year"
        type="year"
        placeholder="选择年份"
        format="YYYY"
        value-format="YYYY"
        @change="loadData"
      />

      <el-select v-model="categoryId" placeholder="选择类目" clearable @change="loadData">
        <el-option
          v-for="cat in categories"
          :key="cat.id"
          :label="cat.category_name"
          :value="cat.id"
        />
      </el-select>
    </div>

    <el-row :gutter="20">
      <el-col :span="16">
        <div class="data-card">
          <div class="card-header">
            <span class="card-title">热门关键词 TOP50</span>
          </div>
          <el-table :data="keywords" v-loading="loading" stripe height="600">
            <el-table-column type="index" label="排名" width="80" />
            <el-table-column prop="keyword" label="关键词" min-width="200">
              <template #default="{ row, $index }">
                <el-tag
                  :type="$index < 3 ? 'danger' : $index < 10 ? 'warning' : 'info'"
                  size="large"
                >
                  {{ row.keyword }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="appear_count" label="出现次数" width="120" sortable />
            <el-table-column prop="product_count" label="关联商品" width="120" sortable />
            <el-table-column prop="avg_rank" label="平均排名" width="120" sortable>
              <template #default="{ row }">
                {{ row.avg_rank?.toFixed(2) }}
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-col>

      <el-col :span="8">
        <div class="data-card">
          <div class="card-header">
            <span class="card-title">关键词云</span>
          </div>
          <div class="word-cloud">
            <span
              v-for="(kw, index) in keywords.slice(0, 30)"
              :key="kw.keyword"
              class="word-item"
              :style="{
                fontSize: `${Math.max(12, 32 - index)}px`,
                color: index < 3 ? '#f56c6c' : index < 10 ? '#e6a23c' : '#409eff',
                opacity: Math.max(0.4, 1 - index * 0.02)
              }"
            >
              {{ kw.keyword }}
            </span>
          </div>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { getKeywords, getCategories } from '../utils/api'

const loading = ref(false)
const dateRange = ref('day')
const date = ref('')
const month = ref('')
const year = ref('')
const categoryId = ref('')
const categories = ref([])
const keywords = ref([])

const handleDateRangeChange = () => {
  date.value = ''
  month.value = ''
  year.value = ''
  loadData()
}

const loadData = async () => {
  loading.value = true
  try {
    const params = {
      dateRange: dateRange.value,
      date: date.value,
      month: month.value,
      year: year.value,
      categoryId: categoryId.value,
      limit: 50
    }

    const res = await getKeywords(params)
    keywords.value = res.list
  } catch (err) {
    console.error('Load keywords error:', err)
  } finally {
    loading.value = false
  }
}

const loadCategories = async () => {
  try {
    const res = await getCategories()
    categories.value = res.list
  } catch (err) {
    console.error('Load categories error:', err)
  }
}

onMounted(() => {
  loadCategories()
  loadData()
})
</script>

<style scoped>
.word-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding: 20px;
  justify-content: center;
}

.word-item {
  display: inline-block;
  padding: 4px 8px;
  border-radius: 4px;
  transition: all 0.3s;
  cursor: pointer;
}

.word-item:hover {
  background: #f5f7fa;
  transform: scale(1.1);
}
</style>
