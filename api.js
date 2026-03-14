// api.js - Modular service for data fetching
const API_BASE = 'https://api.coingecko.com/api/v3';

const ApiService = {
    /**
     * Fetch top coins by market cap using CoinGecko Api. Includes 7d sparkline and 24h data.
     */
    async getTopCoins(limit = 100) {
        try {
            const url = `${API_BASE}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=${limit}&page=1&sparkline=true&price_change_percentage=24h`;
            const response = await fetch(url);
            if (!response.ok) {
                console.warn(`CoinGecko rate limit or error hit. Status: ${response.status}. Falling back to mock data.`);
                return this.getMockData(limit);
            }
            return await response.json();
        } catch (error) {
            console.error('Error fetching top coins:', error);
            return this.getMockData(limit); // Fallback to mock data on fail
        }
    },

    /**
     * Fetch global market data for the scrolling ticker
     */
    async getGlobalData() {
        try {
            const response = await fetch(`${API_BASE}/global`);
            if (!response.ok) throw new Error('Global data fetch failed');
            return await response.json();
        } catch (error) {
            console.error('Error fetching global data:', error);
            return null; // Handle smoothly in UI
        }
    },

    /**
     * Provides mock data for times when API rate limit is reached
     */
    getMockData(limit) {
        return Array.from({ length: limit }, (_, i) => {
            const basePrice = Math.random() * 500 + 10;
            const fluctuation = basePrice * 0.1; // 10% fluctuation
            
            return {
                id: `coin-${i}`,
                symbol: ['BTC', 'ETH', 'SOL', 'ADA', 'XRP', 'DOT'][i % 6] + (i > 5 ? i : ''),
                name: `Crypto Project ${i+1}`,
                image: "https://assets.coingecko.com/coins/images/1/large/bitcoin.png",
                current_price: basePrice,
                price_change_percentage_24h: (Math.random() - 0.5) * 15,
                market_cap: Math.random() * 50000000000,
                total_volume: Math.random() * 1000000000,
                high_24h: basePrice + fluctuation,
                low_24h: basePrice - fluctuation,
                sparkline_in_7d: {
                    price: Array.from({ length: 168 }, () => basePrice + (Math.random() - 0.5) * 50)
                }
            };
        });
    }
};
