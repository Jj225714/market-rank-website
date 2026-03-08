<template>
  <div class="page-container">
    <div class="page-header">
      <h1>热销商品排行</h1>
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

      <el-select v-model="rankType" placeholder="榜单类型" clearable @change="loadData">
        <el-option label="交易总量" value="交易" />
        <el-option label="流量总量" value="流量" />
      </el-select>
    </div>

    <div class="data-card">
      <el-table :data="products" v-loading="loading" stripe>
        <el-table-column type="index" label="排名" width="80">
          <template #default="{ $index }">
            <div class="rank-cell">
              <span
                class="rank-num"
                :class="{
                  'rank-top3': $index < 3,
                  'rank-top10': $index >= 3 && $index < 10,
                  'rank-normal': $index >= 10
                }"
              >
                {{ $index + 1 }}
              </span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="商品信息" min-width="300">
          <template #default="{ row }">
            <div class="product-info">
              <el-image
                :src="row.product_image"
                :preview-src-list="[row.product_image]"
                class="product-image"
                fit="cover"
              />
              <div>
                <div class="product-title">{{ row.product_title }}</div>
                <el-tag size="small" type="info">ID: {{ row.product_id }}</el-tag>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="shop_name" label="店铺" min-width="150" />

        <el-table-column label="关键词" min-width="200">
          <template #default="{ row }">
            <el-tag
              v-for="kw in row.keywords?.split(',').slice(0, 3)"
              :key="kw"
              size="small"
              class="keywords-tag"
            >
              {{ kw.trim() }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="uv" label="访客数" width="100" sortable />
        <el-table-column prop="search_uv" label="搜索访客" width="100" sortable />
        <el-table-column prop="pay_buyer_count" label="支付买家" width="100" sortable />

        <el-table-column label="趋势" width="100">
          <template #default="{ row }">
            <div :class="`trend-${row.trend}`">
              <el-icon v-if="row.trend === 'up'"><ArrowUp /></el-icon>
              <el-icon v-if="row.trend === 'down'"><ArrowDown /></el-icon>
              <el-icon v-if="row.trend === 'flat'"><Minus /></el-icon>
              <span v-if="row.rankChange !== 0">{{ Math.abs(row.rankChange) }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button
              type="primary"
              size="small"
              @click="viewTrend(row)"
            >
              趋势
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowUp, ArrowDown, Minus } from '@element-plus/icons-vue'
import { getHotProducts, getCategories } from '../utils/api'

const router = useRouter()
const loading = ref(false)
const dateRange = ref('day')
const date = ref('')
const month = ref('')
const year = ref('')
const categoryId = ref('')
const rankType = ref('')
const categories = ref([])
const products = ref([])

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
      rankType: rankType.value,
      limit: 100
    }

    const res = await getHotProducts(params)
    products.value = res.list
  } catch (err) {
    console.error('Load products error:', err)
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

const viewTrend = (row) => {
  router.push({
    path: '/trends',
    query: {
      type: 'product',
      targetId: row.product_id
    }
  })
}

onMounted(() => {
  loadCategories()
  loadData()
})
</script>
