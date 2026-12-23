import React, { useState, useEffect, useCallback } from 'react';
import { FiTrendingUp, FiCalendar, FiBarChart2, FiArrowUp, FiArrowDown, FiUsers, FiInfo, FiX, FiChevronDown } from 'react-icons/fi';
import Sidebar from '../components/Sidebar';
import Loader from '../components/Loader';
import ReactApexChart from 'react-apexcharts';
import { useTheme } from '../context/ThemeContext';
import { getSalesReport, getSalesBookings } from '../services/api';
import QuickFilterBar from '../components/QuickFilterBar';
import { useBookingFilterFields } from '../hooks/useBookingFilterFields';
import { toFilterParams } from '../utils/bookingFilters';
import { branchColor } from '../utils/branchColors';
import './SalesReport.css';
import { peso, pesoShort } from '../utils/format';
import { todayManila } from '../utils/dates';

const pesoFull = (v) => peso(v);

// This month so far (1st → today), in Manila time. Building the 1st as a local Date and
// calling toISOString() turned it into the last day of the previous month (UTC+8).
const initDefaultDateRange = () => {
  const end   = todayManila();
  const start = `${end.slice(0, 8)}01`;
  const display = `${start} – ${end}`;
  return [
    { id: 'default-date', field: 'dateRange', fieldLabel: 'Date Range', operator: 'is', value: 'custom', dateFrom: start, dateTo: end, displayValue: display },
  ];
};

const PAGE_FIELDS = [{ key: 'dateRange', fieldLabel: 'Date Range', type: 'daterange' }];

const SalesReport = () => {
  const { theme } = useTheme();
  const isDarkMode = theme === 'dark';

  const [loading, setLoading]         = useState(true);
  const [salesData, setSalesData]     = useState(null);
  const [activeFilters, setActiveFilters] = useState(initDefaultDateRange);
  const [openTooltipId, setOpenTooltipId] = useState(null);
  // Bookings behind one branch bar of the "By Branch" chart
  const [salesDrill, setSalesDrill]   = useState(null); // { branch, bookings, loading }

  const filterFields = useBookingFilterFields({ extra: PAGE_FIELDS, exclude: ['appointmentDate'] });

  // Derive API params from active filters
  const dateFilter       = activeFilters.find(f => f.field === 'dateRange');
  const branchFilters    = activeFilters.filter(f => f.field === 'branch');
  const { cf }           = toFilterParams(activeFilters);
  const appliedStartDate = dateFilter?.dateFrom || '';
  const appliedEndDate   = dateFilter?.dateTo   || '';

  const fetchSalesReport = useCallback(async () => {
    try {
      if (!appliedStartDate || !appliedEndDate) {
        return;
      }
      setLoading(true);
      const response = await getSalesReport({ startDate: appliedStartDate, endDate: appliedEndDate, cf });
      setSalesData(response.data.data);
    } catch (error) {
      console.error('Error fetching sales report:', error);
    } finally {
      setLoading(false);
    }
  }, [appliedStartDate, appliedEndDate, cf]);

  useEffect(() => {
    fetchSalesReport();
    setSalesDrill(null); // range/branch changed → stale drill-down
  }, [fetchSalesReport]);

  // Click a branch bar → list the sale bookings behind that branch's total
  const handleSalesBarClick = async (branch) => {
    if (salesDrill?.branch === branch) { setSalesDrill(null); return; } // toggle off
    setSalesDrill({ branch, bookings: [], loading: true });
    try {
      const res = await getSalesBookings({ branch, startDate: appliedStartDate, endDate: appliedEndDate, cf });
      setSalesDrill(prev => prev?.branch === branch
        ? { branch, bookings: res.data.bookings || [], loading: false }
        : prev);
    } catch {
      setSalesDrill(prev => prev?.branch === branch ? { branch, bookings: [], loading: false } : prev);
    }
  };

  const getChartTheme = () => ({
    theme: {
      mode: isDarkMode ? 'dark' : 'light'
    },
    chart: {
      foreColor: isDarkMode ? '#cbd5e1' : '#64748b',
      background: 'transparent',
      toolbar: {
        show: true,
        tools: {
          download: true,
          selection: false,
          zoom: false,
          zoomin: false,
          zoomout: false,
          pan: false,
          reset: false
        }
      }
    },
    tooltip: {
      theme: isDarkMode ? 'dark' : 'light'
    },
    dataLabels: {
      style: {
        colors: [isDarkMode ? '#cbd5e1' : '#64748b']
      }
    },
    grid: {
      borderColor: isDarkMode ? '#334155' : '#e2e8f0'
    },
    legend: {
      labels: {
        colors: isDarkMode ? '#cbd5e1' : '#64748b'
      }
    }
  });

  // Helper functions for insights
  const calculateGrowth = (current, previous) => {
    if (!previous || previous === 0) return 0;
    return Math.round(((current - previous) / previous) * 100 * 100) / 100;
  };

  const getTopBranches = () => {
    if (!salesData) return [];
    const allBranches = rangeSales.byBranch || [];
    return allBranches.sort((a, b) => b.sales - a.sales).slice(0, 5);
  };

  const getTotalBookings = () => salesData?.totalBookings || 0;

  const getAverageSaleValue = () => {
    const total = rangeSales.overall || 0;
    const bookings = getTotalBookings();
    return bookings > 0 ? Math.round(total / bookings) : 0;
  };

  const formatDate = (date) => date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const appliedStart = appliedStartDate ? new Date(appliedStartDate) : null;
  const appliedEnd = appliedEndDate ? new Date(appliedEndDate) : null;
  const rangeDisplay = appliedStart && appliedEnd
    ? `${formatDate(appliedStart)} - ${formatDate(appliedEnd)}`
    : 'Select range';
  const rangeSales = salesData?.rangeSales || { overall: 0, byBranch: [] };
  const previousRangeSales = salesData?.previousRangeSales || { overall: 0, byBranch: [] };
  const rangeFirstHalfSales = salesData?.rangeFirstHalfSales || { overall: 0, byBranch: [] };
  const rangeSecondHalfSales = salesData?.rangeSecondHalfSales || { overall: 0, byBranch: [] };
  const arrivalRateByBranch = salesData?.arrivalRateByBranch || [];
  const arrivalRateMap = arrivalRateByBranch.reduce((acc, item) => {
    acc[item.branch] = item;
    return acc;
  }, {});
  const dailyTrendData = salesData?.dailySalesAndBookings || [];
  const monthlyTrendData = salesData?.monthlySalesAndBookings || [];
  const rangeDays = appliedStart && appliedEnd
    ? Math.floor((appliedEnd.getTime() - appliedStart.getTime()) / 86400000) + 1
    : 0;
  const previousRangeDisplay = appliedStart && appliedEnd && rangeDays > 0
    ? (() => {
        const previousEnd = new Date(appliedStart.getTime() - 86400000);
        const previousStart = new Date(previousEnd.getTime() - (rangeDays - 1) * 86400000);
        return `${formatDate(previousStart)} - ${formatDate(previousEnd)}`;
      })()
    : 'Select range';
  const useDailyTrend = rangeDays > 0 && rangeDays <= 31 && dailyTrendData.length > 0;
  const toggleTooltip = (id) => {
    setOpenTooltipId((current) => (current === id ? null : id));
  };
  const renderInfoTooltip = (id, content) => (
    <span className="info-tooltip">
      <button
        type="button"
        className="info-btn"
        aria-label="Info"
        aria-expanded={openTooltipId === id}
        onClick={() => toggleTooltip(id)}
      >
        <FiInfo />
      </button>
      {openTooltipId === id && (
        <span className="info-popover" role="tooltip">
          {content}
        </span>
      )}
    </span>
  );
  const formatShortDate = (dateStr) => {
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const date = new Date(year, month, day);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };
  const trendCategories = useDailyTrend
    ? dailyTrendData.map((item) => formatShortDate(item.date))
    : monthlyTrendData.map((item) => item.month);
  const trendSales = useDailyTrend
    ? dailyTrendData.map((item) => item.sales)
    : monthlyTrendData.map((item) => item.sales);
  const trendBookings = useDailyTrend
    ? dailyTrendData.map((item) => item.bookings)
    : monthlyTrendData.map((item) => item.bookings);



  if (!salesData && !loading) {
    return (
      <div className="sales-report-page">
        <Sidebar />
        <div className="main-content">
          <div className="page-container">
            <div className="error-message">Failed to load sales report data.</div>
          </div>
        </div>
      </div>
    );
  }

  // Range Sales Overview: horizontal bars, biggest branch first, so every branch name
  // reads in full and each bar carries its amount and share of the total.
  const rangeBranches = [...rangeSales.byBranch].sort((x, y) => y.sales - x.sales);
  const rangeTotal = rangeSales.overall || 0;
  const rangeSaleCount = rangeSales.count ?? null;
  const shareOf = (v) => (rangeTotal ? `${(v / rangeTotal * 100).toFixed(1)}%` : '0%');
  const rangeChartHeight = Math.max(300, rangeBranches.length * 38 + 60);
  const rangeMax = Math.max(0, ...rangeBranches.map(b => b.sales));
  const axisText = isDarkMode ? '#cbd5e1' : '#475569';

  const dailySalesChartOptions = salesData ? {
    ...getChartTheme(),
    chart: {
      ...getChartTheme().chart,
      type: 'bar',
      stacked: true,            // only so ApexCharts draws the "total" label just past each bar's end
      toolbar: { show: false },
      events: {
        dataPointSelection: (_ev, _ctx, config) => {
          const branch = rangeBranches[config.dataPointIndex]?.branch;
          if (branch) handleSalesBarClick(branch);
        }
      }
    },
    plotOptions: {
      bar: {
        horizontal: true,
        borderRadius: 5,
        borderRadiusApplication: 'end',
        barHeight: '68%',
        distributed: true,
        dataLabels: {
          total: {
            enabled: true,
            formatter: (v) => `${pesoFull(v)} · ${shareOf(v)}`,   // exact amount, never rounded to ₱1M
            offsetX: 6,
            style: { fontSize: '11.5px', fontWeight: 600, color: axisText }
          }
        }
      }
    },
    legend: { show: false },
    states: { active: { filter: { type: 'darken', value: 0.7 } } },
    dataLabels: { enabled: false },
    grid: { ...getChartTheme().grid, xaxis: { lines: { show: true } }, yaxis: { lines: { show: false } }, padding: { right: 24 } },
    xaxis: {
      categories: rangeBranches.map(b => b.branch),
      min: 0,
      max: rangeMax ? rangeMax * 1.5 : undefined,      // room for the label at the end of the longest bar
      tickAmount: 5,
      // Every bar carries its exact amount, so rounded axis numbers would only repeat it less precisely
      labels: { show: false },
      axisTicks: { show: false }
    },
    yaxis: {
      labels: { maxWidth: 130, style: { fontSize: '12px', fontWeight: 500, colors: axisText } }
    },
    tooltip: {
      theme: isDarkMode ? 'dark' : 'light',
      custom: ({ dataPointIndex }) => {
        const b = rangeBranches[dataPointIndex];
        if (!b) return '';
        const avg = b.count ? ` · avg ${pesoFull(Math.round(b.sales / b.count))}` : '';
        return `<div class="sr-tip"><strong>${b.branch}</strong><span>${pesoFull(b.sales)} · ${shareOf(b.sales)} of total</span>`
          + `${b.count != null ? `<span>${b.count.toLocaleString('en-PH')} sale${b.count === 1 ? '' : 's'}${avg}</span>` : ''}<em>Click for its bookings</em></div>`;
      }
    },
    colors: rangeBranches.map((b, i) => branchColor(b.branch, i)),
    // Phones: more room past the longest bar so its label fits
    responsive: [{ breakpoint: 600, options: { xaxis: { max: rangeMax ? rangeMax * 2.3 : undefined, tickAmount: 3, labels: { show: false } } } }],
  } : {};

  const dailySalesSeries = salesData ? [{
    name: 'Range Sales',
    data: rangeBranches.map(b => b.sales)
  }] : [];

  // First & Second Half Sales Comparison
  const halfSalesChartOptions = salesData ? {
    ...getChartTheme(),
    chart: {
      ...getChartTheme().chart,
      type: 'bar',
      height: '100%'
    },
    plotOptions: {
      bar: {
        borderRadius: 4,
        columnWidth: '70%'
      }
    },
    // Two series × many branches — per-bar labels overlap into noise; the
    // tooltip and y-axis carry the exact numbers instead.
    dataLabels: { enabled: false },
    xaxis: {
      categories: rangeFirstHalfSales.byBranch.map(b => b.branch),
      labels: {
        rotate: -35,
        rotateAlways: rangeFirstHalfSales.byBranch.length > 6,
        trim: true,
        hideOverlappingLabels: true,
        style: {
          fontSize: '11px',
          colors: isDarkMode ? '#cbd5e1' : '#64748b'
        }
      }
    },
    yaxis: {
      labels: {
        formatter: pesoShort,
        style: {
          colors: isDarkMode ? '#cbd5e1' : '#64748b'
        }
      }
    },
    tooltip: {
      theme: isDarkMode ? 'dark' : 'light',
      shared: true,
      intersect: false,
      y: { formatter: pesoFull }
    },
    colors: ['#2563eb', '#8b5cf6'],
    legend: {
      position: 'top',
      fontSize: '12px'
    }
  } : {};

  const halfSalesSeries = salesData ? [
    {
      name: 'First Half',
      data: rangeFirstHalfSales.byBranch.map(b => b.sales)
    },
    {
      name: 'Second Half',
      data: rangeSecondHalfSales.byBranch.map(b => b.sales)
    }
  ] : [];

  // Current Month Sales by Branch (Pie Chart)
  const currentMonthPieOptions = salesData ? {
    ...getChartTheme(),
    chart: {
      ...getChartTheme().chart,
      type: 'pie',
      height: '100%'
    },
    labels: rangeSales.byBranch.map(b => b.branch),
    colors: rangeSales.byBranch.map((b, i) => branchColor(b.branch, i)),
    legend: {
      position: 'bottom',
      fontSize: '11px',
      itemMargin: { horizontal: 6, vertical: 2 },
      labels: {
        colors: isDarkMode ? '#cbd5e1' : '#64748b'
      }
    },
    // Labels only on slices big enough to hold them — small ones live in the legend/tooltip
    plotOptions: { pie: { dataLabels: { minAngleToShowLabel: 14 } } },
    dataLabels: {
      enabled: true,
      formatter: (val) => `${val.toFixed(0)}%`,
      dropShadow: { enabled: false },
      style: {
        fontSize: '11px',
        colors: ['#fff']
      }
    },
    stroke: { width: 1, colors: [isDarkMode ? '#1e2235' : '#ffffff'] },
    tooltip: {
      theme: isDarkMode ? 'dark' : 'light',
      y: { formatter: pesoFull }
    }
  } : {};

  const currentMonthPieSeries = salesData ? rangeSales.byBranch.map(b => b.sales) : [];

  // Last Month vs Current Month Comparison
  const monthComparisonOptions = salesData ? {
    ...getChartTheme(),
    chart: {
      ...getChartTheme().chart,
      type: 'bar',
      height: '100%'
    },
    plotOptions: {
      bar: {
        borderRadius: 4,
        horizontal: true,
        barHeight: '72%'
      }
    },
    // Full peso labels inside horizontal bars collide with each other — the
    // shared tooltip and ₱k axis tell the story cleanly.
    dataLabels: { enabled: false },
    xaxis: {
      labels: {
        formatter: pesoShort,
        style: {
          fontSize: '11px',
          colors: isDarkMode ? '#cbd5e1' : '#64748b'
        }
      }
    },
    yaxis: {
      labels: {
        maxWidth: 110,
        style: {
          fontSize: '11px',
          colors: isDarkMode ? '#cbd5e1' : '#64748b'
        }
      }
    },
    tooltip: {
      theme: isDarkMode ? 'dark' : 'light',
      shared: true,
      intersect: false,
      y: { formatter: pesoFull }
    },
    colors: ['#f59e0b', '#10b981'],
    legend: {
      position: 'top',
      fontSize: '12px'
    }
  } : {};

  // Merge branches from both months
  const allBranches = salesData ? new Set([
    ...previousRangeSales.byBranch.map(b => b.branch),
    ...rangeSales.byBranch.map(b => b.branch)
  ]) : new Set();

  const lastMonthData = [];
  const currentMonthData = [];

  if (salesData) {
    allBranches.forEach(branch => {
      const previousRange = previousRangeSales.byBranch.find(b => b.branch === branch);
      const currentRange = rangeSales.byBranch.find(b => b.branch === branch);
      lastMonthData.push(previousRange ? previousRange.sales : 0);
      currentMonthData.push(currentRange ? currentRange.sales : 0);
    });
  }

  const monthComparisonSeries = [
    {
      name: 'Last Month',
      data: lastMonthData
    },
    {
      name: 'Current Month',
      data: currentMonthData
    }
  ];

  const monthComparisonCategories = Array.from(allBranches);

  // Yearly Sales - Monthly Breakdown (Column Chart)
  const yearlyChartOptions = salesData ? {
    ...getChartTheme(),
    chart: {
      ...getChartTheme().chart,
      type: 'line',
      height: '100%'
    },
    plotOptions: {
      bar: {
        borderRadius: 4,
        columnWidth: '55%',
        dataLabels: {
          position: 'top'
        }
      }
    },
    stroke: { width: [0, 3], curve: 'smooth' },
    dataLabels: {
      enabled: true,
      enabledOnSeries: [0], // peso labels on the columns only — not on every line point
      formatter: (val) => val > 0 ? pesoShort(val) : '',
      offsetY: -18,
      style: {
        fontSize: '10px',
        fontWeight: 600,
        colors: [isDarkMode ? '#cbd5e1' : '#64748b']
      }
    },
    xaxis: {
      categories: salesData.monthlySalesAndBookings.map(m => m.month),
      labels: {
        rotate: -35,
        hideOverlappingLabels: true,
        style: {
          fontSize: '11px',
          colors: isDarkMode ? '#cbd5e1' : '#64748b'
        }
      }
    },
    yaxis: [
      {
        title: {
          text: 'Sales (₱)',
          style: {
            color: isDarkMode ? '#cbd5e1' : '#64748b'
          }
        },
        labels: {
          formatter: pesoShort,
          style: {
            colors: isDarkMode ? '#cbd5e1' : '#64748b'
          }
        }
      },
      {
        opposite: true,
        title: {
          text: 'Bookings',
          style: {
            color: isDarkMode ? '#cbd5e1' : '#64748b'
          }
        },
        labels: {
          formatter: (val) => Math.round(val),
          style: {
            colors: isDarkMode ? '#cbd5e1' : '#64748b'
          }
        }
      }
    ],
    tooltip: {
      theme: isDarkMode ? 'dark' : 'light',
      shared: true,
      intersect: false,
      y: [{ formatter: pesoFull }, { formatter: (v) => `${v} bookings` }]
    },
    colors: ['#10b981', '#2563eb'],
    legend: {
      position: 'top',
      fontSize: '12px'
    }
  } : {};

  const yearlySeries = salesData ? [
    {
      name: 'Sales',
      type: 'column',
      data: monthlyTrendData.map(m => m.sales)
    },
    {
      name: 'Bookings',
      type: 'line',
      data: monthlyTrendData.map(m => m.bookings)
    }
  ] : [];

  // Monthly Sales & Bookings (Last 12 Months) - Area Chart
  const monthlyTrendOptions = salesData ? {
    ...getChartTheme(),
    chart: {
      ...getChartTheme().chart,
      type: 'area',
      height: '100%'
    },
    stroke: {
      curve: 'smooth',
      width: 2
    },
    fill: {
      type: 'gradient',
      gradient: {
        shadeIntensity: 1,
        opacityFrom: 0.7,
        opacityTo: 0.3
      }
    },
    dataLabels: {
      enabled: false
    },
    xaxis: {
      categories: trendCategories,
      tickAmount: useDailyTrend ? Math.min(trendCategories.length, 10) : undefined,
      labels: {
        rotate: -35,
        rotateAlways: useDailyTrend && trendCategories.length > 10,
        hideOverlappingLabels: true,
        style: {
          fontSize: '10px',
          colors: isDarkMode ? '#cbd5e1' : '#64748b'
        }
      }
    },
    yaxis: [
      {
        title: {
          text: 'Sales (₱)',
          style: {
            color: isDarkMode ? '#cbd5e1' : '#64748b'
          }
        },
        labels: {
          formatter: pesoShort,
          style: {
            colors: isDarkMode ? '#cbd5e1' : '#64748b'
          }
        }
      },
      {
        opposite: true,
        title: {
          text: 'Bookings',
          style: {
            color: isDarkMode ? '#cbd5e1' : '#64748b'
          }
        },
        labels: {
          formatter: (val) => Math.round(val),
          style: {
            colors: isDarkMode ? '#cbd5e1' : '#64748b'
          }
        }
      }
    ],
    tooltip: {
      theme: isDarkMode ? 'dark' : 'light',
      shared: true,
      intersect: false,
      y: [{ formatter: pesoFull }, { formatter: (v) => `${v} bookings` }]
    },
    colors: ['#10b981', '#2563eb'],
    legend: {
      position: 'top',
      fontSize: '12px'
    }
  } : {};

  const monthlyTrendSeries = salesData ? [
    {
      name: 'Sales',
      data: trendSales
    },
    {
      name: 'Bookings',
      data: trendBookings
    }
  ] : [];

  return (
    <div className="sales-report-page">
      <Sidebar />
      <div className="main-content">
        {loading && <Loader message="Loading sales report..." />}
        {!loading && (
        <div className="page-container">
          <div className="page-header">
            <div className="header-left">
              <h1>Sales Report</h1>
              <p className="page-subtitle">Sales = "Arrived &amp; bought", "Arrived not potential" &amp; "Comeback &amp; bought" | Range: {rangeDisplay}</p>
            </div>
          </div>
          <div className="sr-filter-row">
            <QuickFilterBar
              fields={filterFields}
              activeFilters={activeFilters}
              onChange={(f) => setActiveFilters(f)}
              resultLabel="bookings"
            />
          </div>
          {/* rangeError removed — validation handled by QuickFilterBar */}
       

          {salesData && (
          <>
          {/* ── Overall Sales Hero Widget ── */}
          <div className="overall-sales-hero">
            <div className="overall-sales-hero-left">
              <span className="overall-sales-label">Overall Sales</span>
              <div className="overall-sales-amount">₱{rangeSales.overall.toLocaleString('en-PH')}</div>
              <div className="overall-sales-meta">
                {branchFilters.length ? branchFilters.map(f => f.displayValue).join(', ') : 'All Branches'}
                &nbsp;·&nbsp;{rangeDisplay}
              </div>
            </div>
            <div className="overall-sales-hero-right">
              <div className="overall-sales-stat">
                <span className="overall-sales-stat-value">{getTotalBookings().toLocaleString('en-PH')}</span>
                <span className="overall-sales-stat-label">Total Bookings</span>
              </div>
              <div className="overall-sales-divider" />
              <div className="overall-sales-stat">
                <span className="overall-sales-stat-value">₱{getAverageSaleValue().toLocaleString('en-PH')}</span>
                <span className="overall-sales-stat-label">Avg Sale Value</span>
              </div>
              <div className="overall-sales-divider" />
              <div className="overall-sales-stat">
                <span className={`overall-sales-stat-value ${rangeSales.overall >= previousRangeSales.overall ? 'positive' : 'negative'}`}>
                  {rangeSales.overall >= previousRangeSales.overall ? '▲' : '▼'}&nbsp;
                  {Math.abs(calculateGrowth(rangeSales.overall, previousRangeSales.overall))}%
                </span>
                <span className="overall-sales-stat-label">vs Previous Range</span>
              </div>
            </div>
          </div>
          <div className="summary-cards">
            <div
              className="summary-card current-month highlight"
            >
              <div className="card-header">
                <div className="card-icon">
                  <FiCalendar />
                </div>
                <div className="card-header-meta">
                  <span className="card-badge">Current</span>
                  {renderInfoTooltip(
                    'current-range',
                    `Current Range = total sales within ${rangeDisplay}. Growth compares against ${previousRangeDisplay}.`
                  )}
                </div>
              </div>
              <div className="card-content">
                <h3>Current Range</h3>
                <p className="amount">₱{rangeSales.overall.toLocaleString('en-PH')}</p>
                <div className="card-footer">
                  <div className={`growth-indicator ${rangeSales.overall >= previousRangeSales.overall ? 'positive' : 'negative'}`}>
                    {rangeSales.overall >= previousRangeSales.overall ? <FiArrowUp /> : <FiArrowDown />}
                    <span>{Math.abs(calculateGrowth(rangeSales.overall, previousRangeSales.overall))}% vs previous range</span>
                  </div>
                </div>
              </div>
            </div>

            <div
              className="summary-card last-month"
            >
              <div className="card-header">
                <div className="card-icon">
                  <FiBarChart2 />
                </div>
                <div className="card-header-meta">
                  <span className="card-badge">Previous</span>
                  {renderInfoTooltip(
                    'previous-range',
                    `Previous Range = total sales from ${previousRangeDisplay} (same number of days as ${rangeDisplay}).`
                  )}
                </div>
              </div>
              <div className="card-content">
                <h3>Previous Range</h3>
                <p className="amount">₱{previousRangeSales.overall.toLocaleString('en-PH')}</p>
                <span className="card-label">Previous range total</span>
              </div>
            </div>

            <div
              className="summary-card yearly"
            >
              <div className="card-header">
                <div className="card-icon">
                  <FiTrendingUp />
                </div>
                <div className="card-header-meta">
                  <span className="card-badge">Average</span>
                  {renderInfoTooltip(
                    'avg-sale',
                    `Avg Sale Value = total range sales divided by total bookings in ${rangeDisplay}.`
                  )}
                </div>
              </div>
              <div className="card-content">
                <h3>Avg Sale Value</h3>
                <p className="amount">₱{getAverageSaleValue().toLocaleString('en-PH')}</p>
                <span className="card-label">Range average per booking</span>
              </div>
            </div>
          </div>

          {/* Key Metrics */}
          <div className="key-metrics">
            <div
              className="metric-card"
            >
              <div className="metric-icon">
                <FiUsers />
              </div>
              <div className="metric-content">
                <span className="metric-label">Total Bookings</span>
                <p className="metric-value">{getTotalBookings().toLocaleString('en-PH')}</p>
              </div>
              {renderInfoTooltip(
                'total-bookings',
                `Total Bookings = count of bookings (including cancelled) within ${rangeDisplay}.`
              )}
            </div>

            <div
              className="metric-card"
            >
              <div className="metric-icon">
                <FiBarChart2 />
              </div>
              <div className="metric-content">
                <span className="metric-label">Active Branches</span>
                <p className="metric-value">{getTopBranches().length}</p>
              </div>
              {renderInfoTooltip(
                'active-branches',
                `Active Branches = branches with at least one booking within ${rangeDisplay}.`
              )}
            </div>

            <div
              className="metric-card"
            >
              <div className="metric-icon">
                <FiTrendingUp />
              </div>
              <div className="metric-content">
                <span className="metric-label">Growth Rate</span>
                <p className="metric-value">{calculateGrowth(rangeSales.overall, previousRangeSales.overall)}%</p>
              </div>
              {renderInfoTooltip(
                'growth-rate',
                `Growth Rate = percentage change between ${rangeDisplay} and ${previousRangeDisplay}.`
              )}
            </div>
          </div>

          {/* Top Performing Branches */}
          <div className="insights-section">
            <div className="section-header">
              <h2>Top Performing Branches</h2>
              <span className="section-subtitle">Range: {rangeDisplay}</span>
            </div>
            {getTopBranches().length > 0 ? (
              <div className="branches-grid">
                {getTopBranches().map((branch, index) => (
                  <div key={branch.branch} className="branch-card">
                    <div className="branch-rank">#{index + 1}</div>
                    <div className="branch-info">
                      <h4>{branch.branch}</h4>
                      <p className="branch-sales">₱{branch.sales.toLocaleString('en-PH')}</p>
                      <p className="branch-arrival-rate">
                        Arrival rate: {(arrivalRateMap[branch.branch]?.arrivalRate || 0).toFixed(2)}%
                      </p>
                      <p className="branch-arrival-count">
                        Arrivals: {arrivalRateMap[branch.branch]?.arrivals || 0} / {arrivalRateMap[branch.branch]?.bookings || 0}
                      </p>
                      <div className="branch-percentage">
                        {((branch.sales / rangeSales.overall) * 100).toFixed(1)}% of total
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="no-data">No branch data available</div>
            )}
          </div>

          {/* Charts Grid */}
          <div className="charts-grid">
            {/* Daily Sales */}
            <div className="chart-card">
              <div className="chart-header sr-overview-header">
                <div>
                  <h3>Range Sales Overview</h3>
                  <span className="chart-subtitle">By branch · {rangeDisplay} · click a bar for its bookings</span>
                </div>
                <div className="sr-overview-total">
                  <span className="sr-overview-label">Total sales</span>
                  <strong>{pesoFull(rangeTotal)}</strong>
                  <span className="sr-overview-meta">
                    {rangeSaleCount != null && `${rangeSaleCount.toLocaleString('en-PH')} sales · `}
                    {rangeBranches.length} branch{rangeBranches.length === 1 ? '' : 'es'}
                  </span>
                </div>
              </div>
              <div className="chart-content" style={{ minHeight: rangeChartHeight }}>
                {rangeBranches.length > 0 ? (
                  <ReactApexChart
                    options={dailySalesChartOptions}
                    series={dailySalesSeries}
                    type="bar"
                    height={rangeChartHeight}
                  />
                ) : (
                  <div className="no-data">No sales data for selected range</div>
                )}
              </div>
              {/* Booking breakdown for the clicked branch bar */}
              {salesDrill && (
                <div className="dr-drilldown">
                  <div className="dr-drilldown-header">
                    <div className="dr-drilldown-title">
                      <FiChevronDown size={16} />
                      <strong>{salesDrill.branch}</strong>
                      {!salesDrill.loading && (
                        <span className="dr-drilldown-count">
                          {salesDrill.bookings.length} booking{salesDrill.bookings.length !== 1 ? 's' : ''} ·
                          {' '}₱{salesDrill.bookings.reduce((s, b) => s + (b.totalPrice || 0), 0).toLocaleString('en-PH')}
                        </span>
                      )}
                    </div>
                    <button className="dr-drilldown-close" onClick={() => setSalesDrill(null)} title="Close">
                      <FiX size={15} />
                    </button>
                  </div>
                  {salesDrill.loading ? (
                    <div className="dr-drilldown-msg">Loading bookings…</div>
                  ) : salesDrill.bookings.length === 0 ? (
                    <div className="dr-drilldown-msg">No sale bookings found for {salesDrill.branch} in this range</div>
                  ) : (
                    <div className="dr-drilldown-table-wrap" style={{ maxHeight: 320, overflow: 'auto' }}>
                      <table className="bookings-table">
                        <thead>
                          <tr>
                            <th>Name</th><th>Date</th><th>Treatment</th><th>Status</th>
                            <th>Price</th><th>Payment</th><th>Agent</th>
                          </tr>
                        </thead>
                        <tbody>
                          {salesDrill.bookings.map((b) => (
                            <tr key={b.recordId}>
                              <td><strong>{b.firstName} {b.lastName}</strong>{b.isPromoHunter && <span title="Promo Hunter"> 🎯</span>}</td>
                              <td style={{ whiteSpace: 'nowrap' }}>{b.date}{b.time ? ` · ${b.time}` : ''}</td>
                              <td>{b.treatment}</td>
                              <td><span className={`status-badge status-${(b.status || '').toLowerCase().replace(/\s+/g, '-')}`}>{b.status}</span></td>
                              <td>₱{Number(b.totalPrice || 0).toLocaleString('en-PH')}</td>
                              <td>{b.paymentMode}</td>
                              <td>{b.agent}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* First & Second Half Comparison */}
            <div className="chart-card">
              <div className="chart-header">
                <h3>Range Split Analysis</h3>
                <span className="chart-subtitle">Range halves: {rangeDisplay}</span>
              </div>
              <div className="chart-content">
                <div className="half-summary">
                  <div className="half-item first">
                    <span className="label">First Half Total:</span>
                    <span className="value">₱{rangeFirstHalfSales.overall.toLocaleString('en-PH')}</span>
                  </div>
                  <div className="half-item second">
                    <span className="label">Second Half Total:</span>
                    <span className="value">₱{rangeSecondHalfSales.overall.toLocaleString('en-PH')}</span>
                  </div>
                </div>
                <ReactApexChart
                  options={halfSalesChartOptions}
                  series={halfSalesSeries}
                  type="bar"
                  height="100%"
                />
              </div>
            </div>

            {/* Current Month Distribution */}
            <div className="chart-card">
              <div className="chart-header">
                <h3>Range Sales Distribution</h3>
                <span className="chart-subtitle">Range: {rangeDisplay}</span>
              </div>
              <div className="chart-content">
                {rangeSales.byBranch.length > 0 ? (
                  <ReactApexChart
                    options={currentMonthPieOptions}
                    series={currentMonthPieSeries}
                    type="pie"
                    height="100%"
                  />
                ) : (
                  <div className="no-data">No sales data for selected range</div>
                )}
              </div>
            </div>

            {/* Month Comparison */}
            <div className="chart-card">
              <div className="chart-header">
                <h3>Range Comparison</h3>
                <span className="chart-subtitle">Previous range vs Current range</span>
              </div>
              <div className="chart-content">
                <ReactApexChart
                  options={{...monthComparisonOptions, xaxis: { ...monthComparisonOptions.xaxis, categories: monthComparisonCategories }}}
                  series={monthComparisonSeries}
                  type="bar"
                  height="100%"
                />
              </div>
            </div>

            {/* Yearly Sales - Full Width */}
            <div className="chart-card full-width">
              <div className="chart-header">
                <h3>Monthly Sales Report</h3>
                <span className="chart-subtitle">Range: {rangeDisplay}</span>
              </div>
              <div className="chart-content">
                <ReactApexChart
                  options={yearlyChartOptions}
                  series={yearlySeries}
                  type="line"
                  height="100%"
                />
              </div>
            </div>

            {/* Monthly Trend - Full Width */}
            <div className="chart-card full-width">
              <div className="chart-header">
                <h3>Sales & Bookings Trend</h3>
                <span className="chart-subtitle">Range: {rangeDisplay}</span>
              </div>
              <div className="chart-content">
                <ReactApexChart
                  options={monthlyTrendOptions}
                  series={monthlyTrendSeries}
                  type="area"
                  height="100%"
                />
              </div>
            </div>
          </div>
          </>
          )}
        </div>
        )}
      </div>
    </div>
  );
};

export default SalesReport;
