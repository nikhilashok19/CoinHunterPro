// hunter.js - Analysis and matching logic engine

const HunterEngine = {
    /**
     * Calculates the Relative Strength Index (RSI) using 14-period Wilder smoothing method.
     * @param {number[]} prices - Array of historical prices
     * @param {number} period - RSI period (default 14)
     * @returns {number} Current RSI value
     */
    calculateRSI(prices, period = 14) {
        if (!prices || prices.length <= period) return 50;

        let gains = 0;
        let losses = 0;

        // Stage 1: Initial calculations
        for (let i = 1; i <= period; i++) {
            const difference = prices[i] - prices[i - 1];
            if (difference >= 0) {
                gains += difference;
            } else {
                losses -= difference;
            }
        }

        let avgGain = gains / period;
        let avgLoss = losses / period;

        // Stage 2: Smoothed averages
        for (let i = period + 1; i < prices.length; i++) {
            const difference = prices[i] - prices[i - 1];
            if (difference >= 0) {
                avgGain = (avgGain * (period - 1) + difference) / period;
                avgLoss = (avgLoss * (period - 1)) / period;
            } else {
                avgGain = (avgGain * (period - 1)) / period;
                avgLoss = (avgLoss * (period - 1) - difference) / period;
            }
        }

        if (avgLoss === 0) return 100;
        
        const rs = avgGain / avgLoss;
        return 100 - (100 / (1 + rs));
    },

    /**
     * Calculates the Confidence Score based on RSI and Price proximity to 24h Low.
     * @returns {Object} {score, reason}
     */
    calculateConfidence(rsi, currentPrice, low24h) {
        if (!low24h || low24h === 0) return { score: 50, reason: "Neutral / Missing Data" };
        
        const priceDiffRatio = (currentPrice - low24h) / low24h;
        
        if (rsi < 20 && priceDiffRatio <= 0.005) {
            return { score: 95, reason: "Extreme Oversold RSI + Critical Support Level Reached" };
        } else if (rsi >= 20 && rsi < 30 && priceDiffRatio <= 0.02) {
            return { score: 75, reason: "Oversold Zone + Approaching Support" };
        } else {
            return { score: 50, reason: "Neutral Market Conditions" };
        }
    },

    /**
     * The Hunter Algorithm to flag BUY signals based on system specifications.
     * Evaluates if Price = 24h Low AND RSI < 30.
     * @param {Object} coin - Coin data object from API
     * @returns {Object} Signal evaluation result
     */
    evaluateSignal(coin) {
        let rsi = 50; 
        
        // Use 7-day sparkline hourly prices to compute current RSI if available
        if (coin.sparkline_in_7d && coin.sparkline_in_7d.price && coin.sparkline_in_7d.price.length > 0) {
            rsi = this.calculateRSI(coin.sparkline_in_7d.price, 14);
        }

        // Determine if price is at 24h low 
        // Adding a small functional tolerance (0.5%) for practical prototype usefulness
        const isAtLow = coin.current_price <= coin.low_24h * 1.005; 
        
        // Strict specification matching boolean
        const isExactLow = coin.current_price <= coin.low_24h; 
        
        const isOversold = rsi < 30;

        const confidence = this.calculateConfidence(rsi, coin.current_price, coin.low_24h);

        return {
            isBuy: isAtLow && isOversold,
            rsi: parseFloat(rsi.toFixed(2)),
            atLow: isAtLow,
            exactLowMatch: isExactLow,
            confidence: confidence
        };
    },

    /**
     * Scans the full market data payload array
     */
    scanMarket(marketData) {
        return marketData.map(coin => {
            const signal = this.evaluateSignal(coin);
            return {
                ...coin,
                hunter_signal: signal
            };
        });
    }
};
