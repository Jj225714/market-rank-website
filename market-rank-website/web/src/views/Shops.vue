<template>
  <div class="page-container">
    <div class="page-header">
      <h1>热销店铺排行</h1>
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

      <el-select v-model="sortBy" placeholder="排序方式" @change="loadData">
        <el-option label="商品数量" value="productCount" />
        <el-option label="平均排名" value="avgRank" />
        <el-option label="TOP3数量" value="top3Count" />
      </el-select>
    </div>

    <div class="data-card">
      <el-table :data="shops" v-loading="loading" stripe>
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

        <el-table-column label="店铺名称" min-width="200">
          <template #default="{ row }">
            <div class="shop-info">
              <el-avatar :size="40" :src="row.shop_logo" />
              <span class="shop-name">{{ row.shop_name }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="product_count" label="商品数" width="100" sortable />
        <el-table-column prop="avg_rank" label="平均排名" width="120" sortable>
          <template #default="{ row }">
            {{ row.avg_rank?.toFixed(2) }}
          </template>
        </el-table-column>
        <el-table-column prop="best_rank" label="最佳排名" width="100" sortable />
        <el-table-column prop="top3_count" label="TOP3" width="80" sortable />
        <el-table-column prop="top10_count" label="TOP10" width="80" sortable />

        <el-table-column label="最佳商品" min-width="250">
          <template #default="{ row }">
            <div v-if="row.bestProduct" class="best-product">
              <el-image
                :src="row.bestProduct.product_image"
                class="best-product-img"
                fit="cover"
              />
              <div class="best-product-info">
                <div class="best-product-title">{{ row.bestProduct.product_title }}</div>
                <el-tag size="small" type="danger">排名 {{ row.bestProduct.rank_num }}</el-tag>
              </div>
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
import { getHotShops, getCategories } from '../utils/api'

const router = useRouter()
const loading = ref(false)
const dateRange = ref('day')
const date = ref('')
const month = ref('')
const year = ref('')
const categoryId = ref('')
const sortBy = ref('productCount')
const categories = ref([])
const shops = ref([])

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
      sortBy: sortBy.value,
      limit: 100
    }

    const res = await getHotShops(params)
    shops.value = res.list
  } catch (err) {
    console.error('Load shops error:', err)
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
      type: 'shop',
      targetId: row.shop_name
    }
  })
}

onMounted(() => {
  loadCategories()
  loadData()
})
</script>

<style scoped>
.shop-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.shop-name {
  font-weight: 500;
  color: #303133;
}

.best-product {
  display: flex;
  align-items: center;
  gap: 12px;
}

.best-product-img {
  width: 50px;
  height: 50px;
  border-radius: 4px;
}

.best-product-info {
  flex: 1;
}

.best-product-title {
  font-size: 12px;
  color: #606266;
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 150px;
}
</style>
