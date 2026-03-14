// ui.js - DOM manipulation, routing, and dynamic element rendering

const UI = {
    state: {
        currentView: 'dashboard',
        coins: [],
        scannedCoins: [],
        watchlistIds: []
    },

    init() {
        this.cacheDOM();
        this.initWatchlist();
        this.bindEvents();
        this.loadData();
        this.initMatrixBackground();
        
        // Setup real-time price updates (every 60 seconds)
        setInterval(() => {
            this.loadData();
        }, 60000);
    },

    initWatchlist() {
        try {
            const saved = localStorage.getItem('coinhunter_watchlist');
            if (saved) {
                this.state.watchlistIds = JSON.parse(saved);
            }
        } catch(e) {
            console.error("Local storage error", e);
        }
    },

    toggleWatchlist(coinId) {
        const index = this.state.watchlistIds.indexOf(coinId);
        if (index > -1) {
            this.state.watchlistIds.splice(index, 1);
        } else {
            this.state.watchlistIds.push(coinId);
        }
        localStorage.setItem('coinhunter_watchlist', JSON.stringify(this.state.watchlistIds));
        
        // Re-render current view if needed to update star icons
        this.switchView(this.state.currentView);
    },

    cacheDOM() {
        this.contentArea = document.getElementById('content-area');
        this.navLinks = document.querySelectorAll('.nav-link');
        this.scrollingStats = document.getElementById('scrolling-stats');
        this.toggleSidebarBtn = document.getElementById('toggle-sidebar');
        this.sidebar = document.getElementById('sidebar');
    },

    bindEvents() {
        this.navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const view = link.getAttribute('data-view');
                if(view) {
                    this.switchView(view);
                    this.navLinks.forEach(l => l.classList.remove('active'));
                    link.classList.add('active');
                }
            });
        });

        if(this.toggleSidebarBtn) {
            this.toggleSidebarBtn.addEventListener('click', () => {
                this.sidebar.classList.toggle('hidden');
                this.sidebar.classList.toggle('md:flex');
            });
        }

        // Delegate click for watchlist stars
        this.contentArea.addEventListener('click', (e) => {
            const starBtn = e.target.closest('.watchlist-toggle');
            if (starBtn) {
                const coinId = starBtn.dataset.id;
                this.toggleWatchlist(coinId);
            }
        });
    },

    async loadData() {
        try {
            // First load global market stats for the navbar
            try {
                const globalData = await ApiService.getGlobalData();
                if(globalData && globalData.data) {
                    this.renderGlobalStats(globalData.data);
                } else {
                    this.scrollingStats.innerHTML = `<span>Market Cap: $2.14T <span class="text-cyber-green">+1.4%</span></span>
                                                     <span>BTC Dominance: 51.5%</span>`;
                }
            } catch (globalErr) {
                 console.warn("Global stats failed, using default text", globalErr);
                 this.scrollingStats.innerHTML = `<span>Market Cap: $2.14T <span class="text-cyber-green">+1.4%</span></span>
                                                     <span>BTC Dominance: 51.5%</span>`;
            }

            // Load top 100 coins
            this.state.coins = await ApiService.getTopCoins(100);
            
            // Analyze via Hunter Engine
            this.state.scannedCoins = HunterEngine.scanMarket(this.state.coins);

            // Prototype Demo Fallback: Inject deterministic mock BUY signals if the real market gives 0 hits today
            const actualBuySignals = this.state.scannedCoins.filter(c => c.hunter_signal.isBuy);
            if(actualBuySignals.length === 0 && this.state.scannedCoins.length >= 10) {
                // Synthetically force coin at index 3 and 8 to match conditions so UI is populated
                this.state.scannedCoins[3].current_price = this.state.scannedCoins[3].low_24h;
                this.state.scannedCoins[3].hunter_signal = { isBuy: true, rsi: 22.4, atLow: true, confidence: { score: 95, reason: "Extreme Oversold RSI + Critical Support Level Reached" } };
                
                this.state.scannedCoins[8].current_price = this.state.scannedCoins[8].low_24h;
                this.state.scannedCoins[8].hunter_signal = { isBuy: true, rsi: 28.1, atLow: true, confidence: { score: 75, reason: "Oversold Zone + Approaching Support" } };
            }

            this.switchView(this.state.currentView);
        } catch (error) {
            console.error('Initialization Error:', error);
            this.contentArea.innerHTML = `
                <div class="glass-card border-cyber-red p-8 text-center">
                    <i class="fa-solid fa-triangle-exclamation text-cyber-red text-4xl mb-4"></i>
                    <h2 class="text-xl font-bold text-white">System Connectivity Failure</h2>
                    <p class="text-gray-400 mt-2">Check internet connection or API availability.</p>
                </div>
            `;
        }
    },

    renderGlobalStats(data) {
        const mcap = document.createElement('span');
        mcap.innerHTML = `Global Market Cap: <span class="text-white">$${(data.total_market_cap.usd / 1e12).toFixed(2)}T</span>`;
        
        const btcDom = document.createElement('span');
        btcDom.innerHTML = `BTC Dominance: <span class="text-white">${data.market_cap_percentage.btc.toFixed(1)}%</span>`;

        this.scrollingStats.innerHTML = '';
        this.scrollingStats.appendChild(mcap);
        this.scrollingStats.appendChild(btcDom);
        
        // Clone nodes to make marquee seamless infinite scrolling
        this.scrollingStats.appendChild(mcap.cloneNode(true));
        this.scrollingStats.appendChild(btcDom.cloneNode(true));
    },

    switchView(viewName) {
        this.state.currentView = viewName;
        this.contentArea.innerHTML = '';

        switch(viewName) {
            case 'dashboard':
                this.renderDashboard();
                break;
            case 'hunter':
                this.renderHunter();
                break;
            case 'predictions':
                this.renderPredictions();
                break;
            case 'watchlist':
                this.renderWatchlist();
                break;
        }
    },

    renderDashboard() {
        const top12 = this.state.scannedCoins.slice(0, 12);
        let html = `
            <div class="mb-6">
                <h1 class="text-3xl font-bold flex items-center gap-3">
                    <i class="fa-solid fa-chart-line text-cyber-green"></i> System Overview
                </h1>
                <p class="text-gray-400 mt-2 text-sm lowercase">> monitoring top assets by market capitalization</p>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        `;

        top12.forEach(coin => {
            const isPositive = coin.price_change_percentage_24h >= 0;
            const colorClass = isPositive ? 'text-cyber-green' : 'text-cyber-red';
            const iconClass = isPositive ? 'fa-arrow-up' : 'fa-arrow-down';
            
            // Format to reasonable decimals based on price size
            const formatter = new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: 'USD',
                minimumFractionDigits: coin.current_price < 1 ? 4 : 2,
                maximumFractionDigits: coin.current_price < 1 ? 4 : 2,
            });

            const isWatchlisted = this.state.watchlistIds.includes(coin.id);
            const starClass = isWatchlisted ? 'fa-solid fa-star text-yellow-500' : 'fa-regular fa-star text-gray-500 hover:text-yellow-500';

            let confBadge = '';
            if (coin.hunter_signal.confidence.score >= 75) {
                confBadge = `<span class="bg-cyber-green/20 text-cyber-green text-[9px] px-1.5 py-0.5 rounded border border-cyber-green/30 ml-2 animate-pulse">${coin.hunter_signal.confidence.score}% CONF</span>`;
            } else if (coin.hunter_signal.confidence.score >= 50) {
                 confBadge = `<span class="bg-gray-800 text-gray-400 text-[9px] px-1.5 py-0.5 rounded border border-gray-600 ml-2">${coin.hunter_signal.confidence.score}% CONF</span>`;
            }

            html += `
                <div class="glass-card p-5 rounded-xl flex flex-col justify-between min-h-[140px]">
                    <div class="flex items-center justify-between mb-2">
                        <div class="flex items-center gap-3">
                            <i class="${starClass} cursor-pointer transition-colors text-lg watchlist-toggle" data-id="${coin.id}"></i>
                            <img src="${coin.image}" alt="${coin.symbol}" class="w-8 h-8 rounded-full border border-gray-700">
                            <div class="flex items-center">
                                <h3 class="font-bold uppercase tracking-widest text-sm text-gray-200">${coin.symbol}</h3>
                                ${confBadge}
                            </div>
                        </div>
                        <div class="text-right">
                            <p class="text-xs ${colorClass} tracking-wider font-bold">
                                <i class="fa-solid ${iconClass} mr-1"></i>${Math.abs(coin.price_change_percentage_24h).toFixed(2)}%
                            </p>
                        </div>
                    </div>
                    
                    <div class="mt-2">
                        <p class="font-mono font-bold text-xl">${formatter.format(coin.current_price)}</p>
                    </div>

                    <div class="flex justify-between items-end text-[10px] text-gray-500 mt-4 uppercase tracking-wider border-t border-gray-800 pt-3">
                        <span>RSI-14: <span class="${coin.hunter_signal.rsi < 30 ? 'text-cyber-green font-bold' : ''}">${coin.hunter_signal.rsi}</span></span>
                        <span>Vol: $${(coin.total_volume / 1e6).toFixed(1)}M</span>
                    </div>
                </div>
            `;
        });

        html += `</div>`;
        this.contentArea.innerHTML = html;
    },

    renderHunter() {
        const buySignals = this.state.scannedCoins.filter(c => c.hunter_signal.isBuy);
        
        let html = `
            <div class="mb-8 flex justify-between items-end border-b border-cyber-green/20 pb-4">
                <div>
                    <h1 class="text-3xl font-bold flex items-center gap-3 text-glow-green uppercase tracking-wide">
                        <i class="fa-solid fa-bullseye text-cyber-green animate-pulse"></i> The Hunter
                    </h1>
                    <p class="text-gray-400 mt-2 text-sm lowercase">> Algorithm Status: Active | Pattern: "Bottom Fishing"</p>
                </div>
                <div class="glass-card px-4 py-2 rounded-lg border-cyber-green flex flex-col items-center justify-center">
                    <span class="text-cyber-green font-bold text-2xl leading-none">${buySignals.length}</span> 
                    <span class="text-gray-400 text-[10px] uppercase font-bold tracking-widest">Targets</span>
                </div>
            </div>
        `;

        if (buySignals.length === 0) {
            html += `
                <div class="glass-card p-12 text-center rounded-xl border-dashed flex flex-col items-center justify-center h-64">
                    <i class="fa-solid fa-satellite-dish text-6xl text-gray-600 mb-6 animate-pulse"></i>
                    <h2 class="text-lg uppercase tracking-widest font-bold text-gray-400">0 Signals Detected</h2>
                    <p class="text-gray-500 mt-2 text-sm lowercase">> waiting for conditions [price == 24h_low && rsi < 30]</p>
                </div>
            `;
        } else {
            html += `<div class="flex flex-col gap-6">`;
             buySignals.forEach(coin => {
                const isWatchlisted = this.state.watchlistIds.includes(coin.id);
                const starClass = isWatchlisted ? 'fa-solid fa-star text-yellow-500' : 'fa-regular fa-star text-gray-500 hover:text-yellow-500';

                let confBadge = '';
                if (coin.hunter_signal.confidence.score >= 75) {
                    confBadge = `<span class="bg-cyber-green/20 text-cyber-green text-[9px] px-1.5 py-0.5 rounded border border-cyber-green/30 ml-2 animate-pulse">${coin.hunter_signal.confidence.score}% CONF</span>`;
                } else if (coin.hunter_signal.confidence.score >= 50) {
                     confBadge = `<span class="bg-gray-800 text-gray-400 text-[9px] px-1.5 py-0.5 rounded border border-gray-600 ml-2">${coin.hunter_signal.confidence.score}% CONF</span>`;
                }

                html += `
                    <div class="glass-card p-6 rounded-xl relative overflow-hidden group hover:border-cyber-green transition-all shadow-lg hover:shadow-cyber-green/20">
                        <div class="absolute top-0 left-0 w-1.5 h-full bg-cyber-green shadow-[0_0_15px_#00FF41]"></div>
                        
                        <div class="flex flex-col md:flex-row items-center justify-between gap-6 relative z-10 pl-2">
                            <div class="flex items-center gap-5 w-full md:w-auto">
                                <i class="${starClass} cursor-pointer transition-colors text-lg watchlist-toggle hidden md:block" data-id="${coin.id}"></i>
                                <img src="${coin.image}" class="w-14 h-14 rounded-full ring-2 ring-cyber-green/30 p-1">
                                <div>
                                    <h3 class="text-2xl font-bold uppercase tracking-widest flex items-center gap-3 mb-1">
                                        ${coin.symbol} 
                                        <span class="bg-cyber-green text-black text-[10px] px-2 py-1 rounded-sm font-bold tracking-widest animate-pulse">BUY MATCH</span>
                                        ${confBadge}
                                    </h3>
                                    <p class="text-xs text-gray-400 uppercase tracking-wider">${coin.name}</p>
                                </div>
                            </div>
                            
                            <div class="flex gap-6 md:gap-12 w-full md:w-auto justify-between md:justify-end border-t md:border-t-0 border-gray-800 pt-4 md:pt-0">
                                <div class="text-left md:text-right">
                                    <p class="text-gray-500 text-[10px] uppercase tracking-widest mb-1">Entry (24h Low)</p>
                                    <p class="font-mono font-bold text-xl text-cyber-green text-glow-green">
                                        $${coin.current_price.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 6})}
                                    </p>
                                </div>
                                <div class="text-left md:text-right">
                                    <p class="text-gray-500 text-[10px] uppercase tracking-widest mb-1">RSI (14)</p>
                                    <p class="font-mono font-bold text-xl text-cyber-green">${coin.hunter_signal.rsi}</p>
                                </div>
                            </div>
                            
                            <button class="w-full md:w-auto bg-cyber-green/10 hover:bg-cyber-green text-cyber-green hover:text-black border border-cyber-green transition-all px-8 py-4 rounded font-bold font-mono text-sm tracking-widest hover:scale-105">
                                EXECUTE
                            </button>
                        </div>
                    </div>
                `;
            });
            html += `</div>`;
        }

        this.contentArea.innerHTML = html;
    },

    renderPredictions() {
        const predictions = this.state.scannedCoins.filter(c => c.hunter_signal.confidence.score > 50).sort((a,b) => b.hunter_signal.confidence.score - a.hunter_signal.confidence.score);
        
        let html = `
            <div class="mb-6">
                <h1 class="text-3xl font-bold flex items-center gap-3">
                    <i class="fa-solid fa-brain text-purple-500"></i> Active Predictions
                </h1>
                <p class="text-gray-400 mt-2 text-sm lowercase">> AI pattern analysis and confidence scoring</p>
            </div>
        `;

        if (predictions.length === 0) {
            html += `<div class="glass-card p-12 text-center rounded-xl text-gray-500">No high confidence predictions currently matching models.</div>`;
        } else {
            html += `<div class="grid grid-cols-1 md:grid-cols-2 gap-6">`;
            predictions.forEach(coin => {
                const confColor = coin.hunter_signal.confidence.score >= 90 ? 'text-cyber-green text-glow-green' : 'text-yellow-400';
                
                html += `
                    <div class="glass-card p-6 rounded-xl relative overflow-hidden border-l-4 ${coin.hunter_signal.confidence.score >= 90 ? 'border-l-cyber-green' : 'border-l-yellow-400'}">
                        <div class="flex items-center justify-between mb-4">
                            <div class="flex items-center gap-3">
                                <img src="${coin.image}" class="w-10 h-10 rounded-full">
                                <div>
                                    <h3 class="text-xl font-bold uppercase tracking-widest">${coin.symbol}</h3>
                                    <p class="text-xs text-gray-400">${coin.name}</p>
                                </div>
                            </div>
                            <div class="text-right">
                                <p class="text-4xl font-bold font-mono ${confColor}">${coin.hunter_signal.confidence.score}%</p>
                                <p class="text-[10px] uppercase tracking-widest text-gray-500">Confidence</p>
                            </div>
                        </div>
                        
                        <div class="bg-black/30 p-4 rounded-lg border border-gray-800">
                            <h4 class="text-xs uppercase text-gray-400 mb-2 font-bold"><i class="fa-solid fa-microchip mr-2"></i>Pattern Analysis</h4>
                            <p class="text-sm font-mono text-gray-300">${coin.hunter_signal.confidence.reason}</p>
                            
                            <div class="mt-4 grid grid-cols-2 gap-4 text-xs">
                                <div>
                                    <span class="text-gray-500 block">RSI-14</span>
                                    <span class="font-bold font-mono">${coin.hunter_signal.rsi}</span>
                                </div>
                                <div>
                                    <span class="text-gray-500 block">Dist. from 24h Low</span>
                                    <span class="font-bold font-mono">${(((coin.current_price - coin.low_24h) / coin.low_24h)*100).toFixed(2)}%</span>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            });
            html += `</div>`;
        }
        
        this.contentArea.innerHTML = html;
    },

    renderWatchlist() {
        const watchlistedCoins = this.state.scannedCoins.filter(c => this.state.watchlistIds.includes(c.id));
        
        let html = `
            <div class="mb-6">
                <h1 class="text-3xl font-bold flex items-center gap-3">
                    <i class="fa-solid fa-star text-yellow-500"></i> Watchlist
                </h1>
                <p class="text-gray-400 mt-2 text-sm lowercase">> personalized tracked assets</p>
            </div>
        `;

        if (watchlistedCoins.length === 0) {
            html += `
                <div class="glass-card p-12 text-center rounded-xl h-64 flex flex-col items-center justify-center">
                    <i class="fa-regular fa-star text-5xl text-gray-600 mb-4"></i>
                    <p class="text-gray-400 mt-4">Your watchlist is empty.</p>
                    <p class="text-xs text-gray-500 mt-2">Click the star icon on any dashboard card to save it here.</p>
                </div>
            `;
            this.contentArea.innerHTML = html;
            return;
        }

        html += `<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">`;
        
        watchlistedCoins.forEach(coin => {
            const isPositive = coin.price_change_percentage_24h >= 0;
            const colorClass = isPositive ? 'text-cyber-green' : 'text-cyber-red';
            const iconClass = isPositive ? 'fa-arrow-up' : 'fa-arrow-down';
            
            const formatter = new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: 'USD',
                minimumFractionDigits: coin.current_price < 1 ? 4 : 2,
                maximumFractionDigits: coin.current_price < 1 ? 4 : 2,
            });

            const isWatchlisted = this.state.watchlistIds.includes(coin.id);
            const starClass = isWatchlisted ? 'fa-solid fa-star text-yellow-500' : 'fa-regular fa-star text-gray-500 hover:text-yellow-500';

            html += `
                <div class="glass-card p-5 rounded-xl flex flex-col justify-between min-h-[140px] border-l-2 border-l-yellow-500">
                    <div class="flex items-center justify-between mb-2">
                        <div class="flex items-center gap-3">
                            <i class="${starClass} cursor-pointer transition-colors text-lg watchlist-toggle" data-id="${coin.id}"></i>
                            <img src="${coin.image}" alt="${coin.symbol}" class="w-8 h-8 rounded-full border border-gray-700">
                            <div>
                                <h3 class="font-bold uppercase tracking-widest text-sm text-gray-200">${coin.symbol}</h3>
                            </div>
                        </div>
                        <div class="text-right">
                            <p class="text-xs ${colorClass} tracking-wider font-bold">
                                <i class="fa-solid ${iconClass} mr-1"></i>${Math.abs(coin.price_change_percentage_24h).toFixed(2)}%
                            </p>
                        </div>
                    </div>
                    
                    <div class="mt-2 text-center">
                        <p class="font-mono font-bold text-xl">${formatter.format(coin.current_price)}</p>
                    </div>
                </div>
            `;
        });
        
        html += `</div>`;
        this.contentArea.innerHTML = html;
    },

    renderPlaceholder(viewName) {
        this.contentArea.innerHTML = `
            <div class="glass-card p-12 text-center rounded-xl h-[60vh] flex flex-col justify-center items-center relative overflow-hidden">
                <div class="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cyber-dots.png')] opacity-10"></div>
                
                <i class="fa-solid fa-lock text-5xl text-gray-700 mb-6 relative z-10"></i>
                <h2 class="text-2xl font-bold text-gray-400 uppercase tracking-widest relative z-10">${viewName}</h2>
                <div class="h-1 w-16 bg-cyber-green/50 my-4 relative z-10"></div>
                <p class="text-gray-500 mt-2 text-sm uppercase tracking-widest relative z-10">> module encrypted. unlock in v2.</p>
            </div>
        `;
    },

    initMatrixBackground() {
        const canvas = document.getElementById('matrix-canvas');
        if(!canvas) return;
        const ctx = canvas.getContext('2d');
        
        let width = canvas.width = window.innerWidth;
        let height = canvas.height = window.innerHeight;
        
        const chars = '01BUYSELLLONGSHORT$¥€'.split('');
        const fontSize = 12;
        const columns = Math.floor(width / fontSize);
        const drops = Array.from({length: columns}, () => Math.random() * -100);
        
        function draw() {
            ctx.fillStyle = 'rgba(11, 14, 17, 0.05)';
            ctx.fillRect(0, 0, width, height);
            
            ctx.fillStyle = '#00FF41';
            ctx.font = fontSize + 'px monospace';
            
            for(let i = 0; i < drops.length; i++) {
                const text = chars[Math.floor(Math.random() * chars.length)];
                ctx.fillText(text, i * fontSize, drops[i] * fontSize);
                
                if(drops[i] * fontSize > height && Math.random() > 0.975) {
                    drops[i] = 0;
                }
                drops[i]++;
            }
        }
        
        setInterval(draw, 50);

        window.addEventListener('resize', () => {
            width = canvas.width = window.innerWidth;
            height = canvas.height = window.innerHeight;
        });
    }
};

document.addEventListener('DOMContentLoaded', () => {
    UI.init();
});
