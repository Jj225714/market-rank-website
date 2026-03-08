<template>
  <div class="page-container">
    <div class="page-header">
      <h1>数据概览</h1>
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

    <div class="stat-grid">
      <div class="stat-item">
        <div class="stat-value">{{ overview.totalProducts }}</div>
        <div class="stat-label">商品总数</div>
      </div>
      <div class="stat-item">
        <div class="stat-value">{{ overview.totalShops }}</div>
        <div class="stat-label">店铺总数</div>
      </div>
      <div class="stat-item">
        <div class="stat-value">{{ overview.totalCategories }}</div>
        <div class="stat-label">类目数量</div>
      </div>
      <div class="stat-item">
        <div class="stat-value">{{ overview.topShop }}</div>
        <div class="stat-label">榜首店铺</div>
      </div>
    </div>

    <div class="data-card">
      <div class="card-header">
        <span class="card-title">热门关键词 TOP3</span>
      </div>
      <div class="keywords-list">
        <el-tag
          v-for="(keyword, index) in overview.hotKeywords"
          :key="keyword"
          :type="index === 0 ? 'danger' : index === 1 ? 'warning' : 'success'"
          size="large"
          class="keywords-tag"
        >
          {{ index + 1 }}. {{ keyword }}
        </el-tag>
      </div>
    </div>

    <div class="data-card">
      <div class="card-header">
        <span class="card-title">排名分布</span>
      </div>
      <v-chart class="chart-container" :option="rankChartOption" autoresize />
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { PieChart, BarChart } from 'echarts/charts'
import { TitleComponent, TooltipComponent, LegendComponent, GridComponent } from 'echarts/components'
import VChart from 'vue-echarts'
import { getOverview, getCategories } from '../utils/api'

use([CanvasRenderer, PieChart, BarChart, TitleComponent, TooltipComponent, LegendComponent, GridComponent])

const dateRange = ref('day')
const date = ref('')
const month = ref('')
const year = ref('')
const categoryId = ref('')
const categories = ref([])

const overview = ref({
  totalProducts: 0,
  totalShops: 0,
  totalCategories: 0,
  hotKeywords: [],
  topShop: '-',
  rankDistribution: { top10: 0, top50: 0, top100: 0 }
})

const rankChartOption = ref({
  tooltip: {
    trigger: 'item'
  },
  legend: {
    bottom: '5%'
  },
  series: [
    {
      type: 'pie',
      radius: ['40%', '70%'],
      avoidLabelOverlap: false,
      itemStyle: {
        borderRadius: 10,
        borderColor: '#fff',
        borderWidth: 2
      },
      label: {
        show: false,
        position: 'center'
      },
      emphasis: {
        label: {
          show: true,
          fontSize: 20,
          fontWeight: 'bold'
        }
      },
      labelLine: {
        show: false
      },
      data: [
        { value: 0, name: 'TOP 10', itemStyle: { color: '#f56c6c' } },
        { value: 0, name: 'TOP 11-50', itemStyle: { color: '#e6a23c' } },
        { value: 0, name: 'TOP 51-100', itemStyle: { color: '#409eff' } }
      ]
    }
  ]
})

const handleDateRangeChange = () => {
  date.value = ''
  month.value = ''
  year.value = ''
  loadData()
}

const loadData = async () => {
  try {
    const params = {
      dateRange: dateRange.value,
      date: date.value,
      month: month.value,
      year: year.value,
      categoryId: categoryId.value
    }

    const res = await getOverview(params)
    overview.value = res

    rankChartOption.value.series[0].data = [
      { value: res.rankDistribution.top10, name: 'TOP 10', itemStyle: { color: '#f56c6c' } },
      { value: res.rankDistribution.top50 - res.rankDistribution.top10, name: 'TOP 11-50', itemStyle: { color: '#e6a23c' } },
      { value: res.rankDistribution.top100 - res.rankDistribution.top50, name: 'TOP 51-100', itemStyle: { color: '#409eff' } }
    ]
  } catch (err) {
    console.error('Load data error:', err)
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
.keywords-list {
  display: flex;
  gap: 16px;
}
</style>
