import { createClient } from '@supabase/supabase-js';
import ApexCharts from 'apexcharts';

// --- Configuration ---
const SUPABASE_URL = 'https://sfinhzxggmcguoymqvmy.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_oQz5Df_4FMBpHIOSMeXZug_pa5D0bhH';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// --- State and UI Elements ---
const badge = document.getElementById('status-badge');

// --- Helper Functions ---
const formatCurrency = (val) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);

async function initDashboard() {
    try {
        // Test connection
        const { data: test, error } = await supabase.from('categorias').select('count');
        if (error) throw error;
        
        badge.innerText = 'Conectado a Supabase';
        badge.classList.add('connected');

        await Promise.all([
            loadKPIs(),
            renderSalesEvolution(),
            renderCategoryPerformance(),
            renderPaymentDistribution(),
            renderGeoDistribution()
        ]);

    } catch (err) {
        console.error('Error initializing dashboard:', err);
        badge.innerText = 'Error de conexión';
        badge.style.background = 'rgba(239, 68, 68, 0.1)';
    }
}

// --- Data Fetching & Rendering ---

async function loadKPIs() {
    // 1. Total Revenue & Orders (from pedidos)
    const { data: ordersData } = await supabase
        .from('pedidos')
        .select('importe_total_usd, estado_pedido');
    
    const totalRevenue = ordersData
        .filter(o => o.estado_pedido === 'completado')
        .reduce((sum, o) => sum + Number(o.importe_total_usd), 0);
    
    const totalOrders = ordersData.length;
    const returnRate = (ordersData.filter(o => o.estado_pedido === 'reembolsado').length / totalOrders * 100).toFixed(1);

    // 2. Total Customers
    const { count: customerCount } = await supabase
        .from('clientes')
        .select('*', { count: 'exact', head: true });

    // Update UI
    document.querySelector('#kpi-revenue .value').innerText = formatCurrency(totalRevenue);
    document.querySelector('#kpi-orders .value').innerText = totalOrders.toLocaleString();
    document.querySelector('#kpi-customers .value').innerText = customerCount.toLocaleString();
    document.querySelector('#kpi-returns .value').innerText = `${returnRate}%`;
}

async function renderSalesEvolution() {
    const { data } = await supabase.from('ventas_diarias').select('*').order('fecha', { ascending: true });
    
    const options = {
        chart: { type: 'area', height: 350, toolbar: { show: false }, zoom: { enabled: false }, forensics: { enabled: true } },
        colors: ['#38bdf8'],
        dataLabels: { enabled: false },
        stroke: { curve: 'smooth', width: 2 },
        series: [{ name: 'Ventas (USD)', data: data.map(i => i.facturacion_total) }],
        xaxis: { categories: data.map(i => i.fecha), labels: { style: { colors: '#94a3b8' } } },
        yaxis: { labels: { formatter: (val) => `$${Math.round(val)}`, style: { colors: '#94a3b8' } } },
        grid: { borderColor: 'rgba(255, 255, 255, 0.05)' },
        fill: {
            type: 'gradient',
            gradient: { shadeIntensity: 1, opacityFrom: 0.4, opacityTo: 0.1, stops: [0, 90, 100] }
        },
        tooltip: { theme: 'dark' }
    };

    new ApexCharts(document.querySelector("#sales-evolution-chart"), options).render();
}

async function renderCategoryPerformance() {
    const { data } = await supabase.from('ventas_por_categoria').select('*').limit(6);

    const options = {
        series: data.map(i => Number(i.facturacion_total)),
        labels: data.map(i => i.categoria),
        chart: { type: 'donut', height: 350 },
        colors: ['#38bdf8', '#6366f1', '#22d3ee', '#14b8a6', '#f43f5e', '#fbbf24'],
        legend: { position: 'bottom', labels: { colors: '#94a3b8' } },
        stroke: { show: false },
        dataLabels: { enabled: true },
        plotOptions: {
            pie: { donut: { size: '70%', background: 'transparent' } }
        },
        tooltip: { theme: 'dark' }
    };

    new ApexCharts(document.querySelector("#category-chart"), options).render();
}

async function renderPaymentDistribution() {
    const { data } = await supabase.from('pedidos').select('id, pagos(metodo_pago)');
    
    const counts = data.reduce((acc, curr) => {
        const method = curr.pagos?.[0]?.metodo_pago || 'Otro';
        acc[method] = (acc[method] || 0) + 1;
        return acc;
    }, {});

    const options = {
        chart: { type: 'bar', height: 350, toolbar: { show: false } },
        plotOptions: { bar: { borderRadius: 10, horizontal: false, columnWidth: '50%' } },
        series: [{ name: 'Pedidos', data: Object.values(counts) }],
        xaxis: { categories: Object.keys(counts), labels: { style: { colors: '#94a3b8' } } },
        yaxis: { labels: { style: { colors: '#94a3b8' } } },
        colors: ['#6366f1'],
        grid: { borderColor: 'rgba(255, 255, 255, 0.05)' },
        tooltip: { theme: 'dark' }
    };

    new ApexCharts(document.querySelector("#payment-chart"), options).render();
}

async function renderGeoDistribution() {
    const { data } = await supabase.from('pedidos').select('pais_envio');
    
    const counts = data.reduce((acc, curr) => {
        acc[curr.pais_envio] = (acc[curr.pais_envio] || 0) + 1;
        return acc;
    }, {});

    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);

    const options = {
        chart: { type: 'bar', height: 350, toolbar: { show: false } },
        plotOptions: { bar: { borderRadius: 4, horizontal: true } },
        series: [{ name: 'Pedidos', data: sorted.map(i => i[1]) }],
        xaxis: { categories: sorted.map(i => i[0]), labels: { style: { colors: '#94a3b8' } } },
        yaxis: { labels: { style: { colors: '#94a3b8' } } },
        colors: ['#22d3ee'],
        grid: { borderColor: 'rgba(255, 255, 255, 0.05)' },
        tooltip: { theme: 'dark' }
    };

    new ApexCharts(document.querySelector("#geo-chart"), options).render();
}

initDashboard();
