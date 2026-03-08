<template>
  <div class="page-container">
    <div class="page-header">
      <h1>趋势分析</h1>
    </div>

    <div class="filter-bar">
      <el-radio-group v-model="type">
        <el-radio-button label="shop">店铺</el-radio-button>
        <el-radio-button label="product">商品</el-radio-button>
      </el-radio-group>

      <el-input
        v-model="targetId"
        :placeholder="type === 'shop' ? '输入店铺名称' : '输入商品ID'"
        style="width: 300px"
      >
        <template #append>
          <el-button @click="loadData">查询</el-button>
        </template>
      </el-input>

      <el-select v-model="days" placeholder="时间范围" @change="loadData">
        <el-option label="近7天" :value="7" />
        <el-option label="近30天" :value="30" />
        <el-option label="近90天" :value="90" />
      </el-select>
    </div>

    <div v-if="trendData.length > 0">
      <div class="data-card">
        <div class="card-header">
          <span class="card-title">{{ type === 'shop' ? '店铺' : '商品' }}趋势</span>
        </div>
        <v-chart class="chart-container" :option="trendChartOption" autoresize />
      </div>

      <div class="data-card" v-if="type === 'shop'">
        <div class="card-header">
          <span class="card-title">商品数量变化</span>
        </div>
        <v-chart class="chart-container" :option="productCountOption" autoresize />
      </div>
    </div>

    <el-empty v-else description="请输入店铺名称或商品ID进行查询" />
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { LineChart, BarChart } from 'echarts/charts'
import { TitleComponent, TooltipComponent, LegendComponent, GridComponent } from 'echarts/components'
import VChart from 'vue-echarts'
import { getTrends } from '../utils/api'

use([CanvasRenderer, LineChart, BarChart, TitleComponent, TooltipComponent, LegendComponent, GridComponent])

const route = useRoute()
const type = ref('shop')
const targetId = ref('')
const days = ref(30)
const trendData = ref([])

const trendChartOption = ref({
  tooltip: {
    trigger: 'axis'
  },
  xAxis: {
    type: 'category',
    data: []
  },
  yAxis: [
    {
      type: 'value',
      name: '排名',
      inverse: true
    }
  ],
  series: []
})

const productCountOption = ref({
  tooltip: {
    trigger: 'axis'
  },
  xAxis: {
    type: 'category',
    data: []
  },
  yAxis: {
    type: 'value',
    name: '商品数'
  },
  series: [{
    type: 'bar',
    data: [],
    itemStyle: {
      color: '#409eff'
    }
  }]
})

const loadData = async () => {
  if (!targetId.value) return

  try {
    const res = await getTrends({
      type: type.value,
      targetId: targetId.value,
      days: days.value
    })
    trendData.value = res.data

    const dates = res.data.map(item => item.crawl_date)

    if (type.value === 'shop') {
      trendChartOption.value = {
        ...trendChartOption.value,
        xAxis: { type: 'category', data: dates },
        series: [
          {
            name: '平均排名',
            type: 'line',
            data: res.data.map(item => item.avg_rank?.toFixed(2)),
            smooth: true,
            itemStyle: { color: '#409eff' }
          },
          {
            name: '最佳排名',
            type: 'line',
            data: res.data.map(item => item.best_rank),
            smooth: true,
            itemStyle: { color: '#67c23a' }
          }
        ]
      }

      productCountOption.value = {
        ...productCountOption.value,
        xAxis: { type: 'category', data: dates },
        series: [{
          name: '商品数量',
          type: 'bar',
          data: res.data.map(item => item.product_count),
          itemStyle: { color: '#409eff' }
        }]
      }
    } else {
      trendChartOption.value = {
        ...trendChartOption.value,
        xAxis: { type: 'category', data: dates },
        series: [
          {
            name: '排名',
            type: 'line',
            data: res.data.map(item => item.rank_num),
            smooth: true,
            itemStyle: { color: '#f56c6c' },
            areaStyle: {
              color: {
                type: 'linear',
                x: 0, y: 0, x2: 0, y2: 1,
                colorStops: [
                  { offset: 0, color: 'rgba(245, 108, 108, 0.3)' },
                  { offset: 1, color: 'rgba(245, 108, 108, 0.05)' }
                ]
              }
            }
          }
        ]
      }
    }
  } catch (err) {
    console.error('Load trends error:', err)
  }
}

watch(() => route.query, (query) => {
  if (query.type) type.value = query.type
  if (query.targetId) {
    targetId.value = query.targetId
    loadData()
  }
}, { immediate: true })
</script>
