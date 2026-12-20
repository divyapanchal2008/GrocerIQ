/**
 * GrocerIQ - Enhanced ChartHelper
 * Premium Dark-themed Chart.js wrappers with animations, responsive fonts, and rich gradients.
 */

const ChartHelper = {
    instances: {},

    // Modern neon & cyber-accent palette tailored for dark interfaces
    colors: [
        '#00d4aa', // Emerald Teal (Primary)
        '#7c3aed', // Royal Violet (Accent)
        '#38bdf8', // Sky Blue
        '#f59e0b', // Amber / Warning
        '#10b981', // Green / Success
        '#ec4899', // Pink / Rose
        '#6366f1', // Indigo
        '#f97316', // Coral Orange
        '#00bcd4', // Cyan
        '#ef4444'  // Crimson / Danger
    ],

    // Utility: Convert hex color to rgba string
    hexToRgba(hex, alpha = 1) {
        let cleanHex = hex.replace('#', '');
        if (cleanHex.length === 3) {
            cleanHex = cleanHex.split('').map(c => c + c).join('');
        }
        const num = parseInt(cleanHex, 16);
        const r = (num >> 16) & 255;
        const g = (num >> 8) & 255;
        const b = num & 255;
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    },

    // Utility: Responsive font size
    getFontSize(base = 12) {
        if (typeof window !== 'undefined' && window.innerWidth < 768) {
            return Math.max(10, base - 2);
        }
        return base;
    },

    // Common dark theme chart options
    getBaseOptions() {
        const fontSize = this.getFontSize(11);
        return {
            responsive: true,
            maintainAspectRatio: false,
            animation: {
                duration: 800,
                easing: 'easeInOutQuart'
            },
            layout: {
                padding: { top: 12, right: 12, bottom: 8, left: 8 }
            },
            interaction: {
                mode: 'index',
                intersect: false
            },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#94a3b8',
                        font: {
                            family: "'Inter', system-ui, -apple-system, sans-serif",
                            size: fontSize,
                            weight: 500
                        },
                        boxWidth: 12,
                        boxHeight: 12,
                        padding: 16,
                        usePointStyle: true,
                        pointStyle: 'circle'
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(20, 24, 41, 0.95)',
                    titleColor: '#f8fafc',
                    bodyColor: '#94a3b8',
                    borderColor: 'rgba(255, 255, 255, 0.12)',
                    borderWidth: 1,
                    padding: 12,
                    cornerRadius: 8,
                    displayColors: true,
                    boxPadding: 4,
                    titleFont: {
                        family: "'Inter', system-ui, sans-serif",
                        size: fontSize + 1,
                        weight: 600
                    },
                    bodyFont: {
                        family: "'JetBrains Mono', monospace",
                        size: fontSize
                    }
                }
            }
        };
    },

    // Common axis scales for dark theme
    getBaseScales() {
        const fontSize = this.getFontSize(11);
        return {
            x: {
                grid: {
                    color: 'rgba(255, 255, 255, 0.05)',
                    drawBorder: false
                },
                ticks: {
                    color: '#94a3b8',
                    font: {
                        family: "'Inter', system-ui, sans-serif",
                        size: fontSize
                    },
                    maxRotation: 45
                }
            },
            y: {
                grid: {
                    color: 'rgba(255, 255, 255, 0.06)',
                    drawBorder: false
                },
                ticks: {
                    color: '#94a3b8',
                    font: {
                        family: "'JetBrains Mono', monospace",
                        size: fontSize
                    },
                    padding: 8
                }
            }
        };
    },

    // Destroy existing chart on canvas
    destroyChart(canvasId) {
        if (this.instances[canvasId]) {
            try {
                this.instances[canvasId].destroy();
            } catch (e) {
                console.warn(`Error destroying chart ${canvasId}:`, e);
            }
            delete this.instances[canvasId];
        }

        const el = typeof canvasId === 'string' ? document.getElementById(canvasId) : canvasId;
        if (el && typeof Chart !== 'undefined' && Chart.getChart) {
            const existing = Chart.getChart(el);
            if (existing) {
                try { existing.destroy(); } catch (e) { /* ignore */ }
            }
        }
    },

    // 1. Line Chart
    createLineChart(canvasId, labels, datasets, customOptions = {}) {
        this.destroyChart(canvasId);
        const el = typeof canvasId === 'string' ? document.getElementById(canvasId) : canvasId;
        if (!el) return null;

        const formattedDatasets = datasets.map((ds, index) => {
            const color = ds.borderColor || this.colors[index % this.colors.length];
            return {
                borderWidth: 2.5,
                pointRadius: 3,
                pointHoverRadius: 6,
                pointBackgroundColor: color,
                pointBorderColor: '#141829',
                pointBorderWidth: 2,
                tension: 0.4,
                ...ds,
                borderColor: color,
                backgroundColor: ds.backgroundColor || 'transparent'
            };
        });

        const config = {
            type: 'line',
            data: { labels, datasets: formattedDatasets },
            options: {
                ...this.getBaseOptions(),
                scales: this.getBaseScales(),
                ...customOptions
            }
        };

        const chart = new Chart(el, config);
        this.instances[canvasId] = chart;
        return chart;
    },

    // 2. Area Chart (Line + Gradient Fill)
    createAreaChart(canvasId, labels, datasets, customOptions = {}) {
        this.destroyChart(canvasId);
        const el = typeof canvasId === 'string' ? document.getElementById(canvasId) : canvasId;
        if (!el) return null;

        const ctx = el.getContext('2d');
        const height = el.clientHeight || 280;

        const formattedDatasets = datasets.map((ds, index) => {
            const color = ds.borderColor || this.colors[index % this.colors.length];
            
            // Build vertical gradient fill
            let gradient;
            try {
                gradient = ctx.createLinearGradient(0, 0, 0, height);
                gradient.addColorStop(0, this.hexToRgba(color, 0.45));
                gradient.addColorStop(0.65, this.hexToRgba(color, 0.12));
                gradient.addColorStop(1, this.hexToRgba(color, 0.0));
            } catch (e) {
                gradient = this.hexToRgba(color, 0.2);
            }

            return {
                fill: true,
                borderWidth: 2.5,
                tension: 0.4,
                pointRadius: 3,
                pointHoverRadius: 6,
                pointBackgroundColor: color,
                pointBorderColor: '#141829',
                pointBorderWidth: 2,
                pointHoverBackgroundColor: '#ffffff',
                pointHoverBorderColor: color,
                ...ds,
                borderColor: color,
                backgroundColor: ds.backgroundColor || gradient
            };
        });

        const config = {
            type: 'line',
            data: { labels, datasets: formattedDatasets },
            options: {
                ...this.getBaseOptions(),
                scales: this.getBaseScales(),
                ...customOptions
            }
        };

        const chart = new Chart(el, config);
        this.instances[canvasId] = chart;
        return chart;
    },

    // 3. Bar Chart (Vertical)
    createBarChart(canvasId, labels, datasets, customOptions = {}) {
        this.destroyChart(canvasId);
        const el = typeof canvasId === 'string' ? document.getElementById(canvasId) : canvasId;
        if (!el) return null;

        const formattedDatasets = datasets.map((ds, index) => {
            const color = ds.backgroundColor || this.colors[index % this.colors.length];
            return {
                borderRadius: 6,
                borderSkipped: false,
                ...ds,
                backgroundColor: color,
                hoverBackgroundColor: this.hexToRgba(typeof color === 'string' ? color : this.colors[0], 0.85)
            };
        });

        const config = {
            type: 'bar',
            data: { labels, datasets: formattedDatasets },
            options: {
                ...this.getBaseOptions(),
                scales: this.getBaseScales(),
                ...customOptions
            }
        };

        const chart = new Chart(el, config);
        this.instances[canvasId] = chart;
        return chart;
    },

    // 4. Horizontal Bar Chart
    createHorizontalBarChart(canvasId, labels, datasets, customOptions = {}) {
        this.destroyChart(canvasId);
        const el = typeof canvasId === 'string' ? document.getElementById(canvasId) : canvasId;
        if (!el) return null;

        const formattedDatasets = datasets.map((ds, index) => {
            const color = ds.backgroundColor || this.colors[index % this.colors.length];
            return {
                borderRadius: 4,
                borderSkipped: false,
                ...ds,
                backgroundColor: color,
                hoverBackgroundColor: this.hexToRgba(typeof color === 'string' ? color : this.colors[0], 0.85)
            };
        });

        const fontSize = this.getFontSize(11);
        const baseScales = {
            x: {
                grid: {
                    color: 'rgba(255, 255, 255, 0.06)',
                    drawBorder: false
                },
                ticks: {
                    color: '#94a3b8',
                    font: { family: "'JetBrains Mono', monospace", size: fontSize }
                }
            },
            y: {
                grid: {
                    display: false,
                    drawBorder: false
                },
                ticks: {
                    color: '#f8fafc',
                    font: { family: "'Inter', system-ui, sans-serif", size: fontSize, weight: 500 },
                    padding: 6
                }
            }
        };

        const config = {
            type: 'bar',
            data: { labels, datasets: formattedDatasets },
            options: {
                ...this.getBaseOptions(),
                indexAxis: 'y',
                scales: {
                    ...baseScales,
                    ...(customOptions.scales || {})
                },
                ...customOptions
            }
        };

        const chart = new Chart(el, config);
        this.instances[canvasId] = chart;
        return chart;
    },

    // 5. Stacked Bar Chart
    createStackedBarChart(canvasId, labels, datasets, customOptions = {}) {
        this.destroyChart(canvasId);
        const el = typeof canvasId === 'string' ? document.getElementById(canvasId) : canvasId;
        if (!el) return null;

        const formattedDatasets = datasets.map((ds, index) => {
            const color = ds.backgroundColor || this.colors[index % this.colors.length];
            return {
                borderRadius: 4,
                ...ds,
                backgroundColor: color
            };
        });

        const baseScales = this.getBaseScales();
        baseScales.x.stacked = true;
        baseScales.y.stacked = true;

        const config = {
            type: 'bar',
            data: { labels, datasets: formattedDatasets },
            options: {
                ...this.getBaseOptions(),
                scales: {
                    ...baseScales,
                    ...(customOptions.scales || {})
                },
                ...customOptions
            }
        };

        const chart = new Chart(el, config);
        this.instances[canvasId] = chart;
        return chart;
    },

    // 6. Doughnut Chart
    createDoughnutChart(canvasId, labels, data, customOptions = {}) {
        this.destroyChart(canvasId);
        const el = typeof canvasId === 'string' ? document.getElementById(canvasId) : canvasId;
        if (!el) return null;

        // Slice palette or repeat if needed
        const backgroundColors = labels.map((_, i) => this.colors[i % this.colors.length]);

        const config = {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{
                    data,
                    backgroundColor: backgroundColors,
                    borderColor: '#141829',
                    borderWidth: 2,
                    hoverOffset: 6
                }]
            },
            options: {
                ...this.getBaseOptions(),
                cutout: '70%',
                plugins: {
                    ...this.getBaseOptions().plugins,
                    legend: {
                        position: window.innerWidth < 768 ? 'bottom' : 'right',
                        labels: {
                            color: '#94a3b8',
                            font: {
                                family: "'Inter', system-ui, sans-serif",
                                size: this.getFontSize(11)
                            },
                            boxWidth: 12,
                            padding: 12,
                            usePointStyle: true
                        }
                    }
                },
                ...customOptions
            }
        };

        const chart = new Chart(el, config);
        this.instances[canvasId] = chart;
        return chart;
    }
};

window.ChartHelper = ChartHelper;
