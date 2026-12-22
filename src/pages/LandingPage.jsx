import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
    Search,
    ArrowRight,
    Layers,
    TrendingDown,
    ShoppingBag,
    Heart,
    Loader2,
    Scale,
} from "lucide-react";

import { Input } from "../components/ui/Input";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Footer } from "../components/navigation/Footer";
import { apiRequest, formatINR } from "../services/api";

export function LandingPage() {
    const navigate = useNavigate();
    const [searchQuery, setSearchQuery] = useState("");
    const [stats, setStats] = useState(null);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        Promise.all([apiRequest("/api/stats"), apiRequest("/api/categories")])
            .then(([statsData, categoriesData]) => {
                setStats(statsData);
                setCategories(Array.isArray(categoriesData) ? categoriesData : []);
            })
            .catch((err) => {
                setError(err.message || "Unable to load catalog stats.");
            })
            .finally(() => setLoading(false));
    }, []);

    const handleSearch = (e) => {
        e.preventDefault();
        const trimmed = searchQuery.trim();
        if (trimmed) {
            navigate(`/compare?q=${encodeURIComponent(trimmed)}`);
        } else {
            navigate("/compare");
        }
    };

    return (
        <div className="relative overflow-hidden pt-28 bg-[#f8fafc] min-h-screen">
            {/* Ambient Background */}
            <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-violet-500/10 rounded-full blur-[180px] -z-10 pointer-events-none" />
            <div className="absolute bottom-0 right-0 w-[450px] h-[450px] bg-cyan-400/10 rounded-full blur-[160px] -z-10 pointer-events-none" />

            {/* HERO */}
            <section className="container mx-auto px-4 md:px-6 relative text-center">
                <motion.div
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5 }}
                >
                    <Badge
                        variant="outline"
                        className="mb-6 py-1.5 px-5 border-amber-300 bg-amber-50 text-amber-700 rounded-full font-semibold"
                    >
                        Sample Prices • Amazon vs Flipkart Comparison
                    </Badge>

                    <h1 className="text-4xl sm:text-5xl md:text-7xl font-black tracking-tight leading-[1.05] mb-6 max-w-5xl mx-auto text-slate-900">
                        Compare Prices Side by Side.
                        <span className="bg-gradient-to-r from-violet-600 via-purple-500 to-cyan-500 bg-clip-text text-transparent">
                            {" "}Pick the Cheaper Store.
                        </span>
                    </h1>

                    <p className="text-base sm:text-lg md:text-xl text-slate-500 mb-10 max-w-2xl mx-auto leading-relaxed">
                        Search across our MySQL catalog of Amazon and Flipkart sample prices,
                        see exact savings on each product, and save favorites to your wishlist.
                    </p>
                </motion.div>

                {/* SEARCH BAR */}
                <motion.div
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.45, delay: 0.15 }}
                    className="max-w-3xl mx-auto mb-16"
                >
                    <form
                        onSubmit={handleSearch}
                        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 rounded-3xl sm:rounded-full border border-slate-200/80 bg-white/90 backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.08)]"
                    >
                        <div className="flex items-center flex-1 px-4 h-12">
                            <Search className="w-5 h-5 text-slate-400 mr-3 shrink-0" />
                            <Input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search products (e.g., iPhone, Sony, Dyson, Watch)..."
                                className="flex-1 border-0 bg-transparent text-slate-900 placeholder:text-slate-400 text-sm sm:text-base font-medium focus-visible:ring-0 shadow-none px-0"
                            />
                        </div>

                        <button
                            type="submit"
                            className="h-12 px-7 rounded-2xl sm:rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-violet-500/20 hover:opacity-95 transition-opacity shrink-0"
                        >
                            Compare Now
                            <ArrowRight className="w-4 h-4" />
                        </button>
                    </form>
                </motion.div>

                {/* REAL DATABASE STATS */}
                <div className="max-w-5xl mx-auto mb-20">
                    {loading ? (
                        <div className="flex items-center justify-center gap-2 text-slate-500 py-8">
                            <Loader2 className="w-5 h-5 animate-spin text-violet-500" />
                            <span className="text-sm font-medium">Loading database stats...</span>
                        </div>
                    ) : error ? (
                        <Card className="p-6 rounded-3xl border border-red-200 bg-red-50/70 text-red-600 text-sm font-medium">
                            {error}
                        </Card>
                    ) : (
                        stats && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                                <Card className="p-6 rounded-3xl border border-slate-200/80 bg-white/80 backdrop-blur-md">
                                    <p className="text-[10px] uppercase font-black tracking-widest text-slate-400 mb-2">
                                        Products in Catalog
                                    </p>
                                    <p className="text-3xl font-black text-slate-900 mb-1">
                                        {stats.total_products}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        Across {stats.total_categories} categories
                                    </p>
                                </Card>

                                <Card className="p-6 rounded-3xl border border-slate-200/80 bg-white/80 backdrop-blur-md">
                                    <p className="text-[10px] uppercase font-black tracking-widest text-slate-400 mb-2">
                                        Price Listings
                                    </p>
                                    <p className="text-3xl font-black text-slate-900 mb-1">
                                        {stats.total_listings}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        Sample prices ({stats.total_platforms} platforms)
                                    </p>
                                </Card>

                                <Card className="p-6 rounded-3xl border border-slate-200/80 bg-white/80 backdrop-blur-md">
                                    <p className="text-[10px] uppercase font-black tracking-widest text-slate-400 mb-2">
                                        Biggest Price Gap
                                    </p>
                                    <p className="text-3xl font-black text-emerald-600 mb-1">
                                        {formatINR(stats.biggest_saving)}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        Highest single-product difference
                                    </p>
                                </Card>

                                <Card className="p-6 rounded-3xl border border-slate-200/80 bg-white/80 backdrop-blur-md">
                                    <p className="text-[10px] uppercase font-black tracking-widest text-slate-400 mb-2">
                                        Cheaper Platform Split
                                    </p>
                                    <p className="text-lg font-black text-slate-900 mb-1">
                                        Amazon {stats.amazon_cheaper_count} • Flipkart {stats.flipkart_cheaper_count}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        Based on sample prices
                                    </p>
                                </Card>
                            </div>
                        )
                    )}
                </div>
            </section>

            {/* BROWSE BY CATEGORY */}
            <section className="py-16 border-y border-slate-200/70 bg-white/50">
                <div className="container mx-auto px-4 md:px-6">
                    <div className="text-center mb-10">
                        <h2 className="text-3xl md:text-4xl font-black text-slate-900 mb-3">
                            Browse by Category
                        </h2>
                        <p className="text-slate-500 max-w-xl mx-auto">
                            Jump straight into side-by-side sample price comparisons.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 max-w-6xl mx-auto">
                        {categories.map((cat) => (
                            <Link
                                key={cat.category_id}
                                to={`/compare?category=${encodeURIComponent(cat.category_name)}`}
                                className="group p-6 rounded-3xl border border-slate-200/80 bg-white hover:border-violet-300 hover:shadow-lg hover:shadow-violet-500/5 transition-all text-center"
                            >
                                <div className="w-11 h-11 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center mx-auto mb-3 group-hover:scale-105 transition-transform">
                                    <Layers className="w-5 h-5" />
                                </div>
                                <h3 className="font-bold text-slate-900 mb-1">{cat.category_name}</h3>
                                <p className="text-xs font-semibold text-slate-500">
                                    {cat.product_count} products
                                </p>
                            </Link>
                        ))}
                    </div>
                </div>
            </section>

            {/* WHAT YOU CAN DO */}
            <section className="py-20 container mx-auto px-4 md:px-6">
                <div className="text-center mb-12">
                    <h2 className="text-3xl md:text-4xl font-black text-slate-900 mb-3">
                        Built for Quick Comparisons
                    </h2>
                    <p className="text-slate-500 max-w-xl mx-auto">
                        Simple, transparent features powered directly by our MySQL database.
                    </p>
                </div>

                <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
                    <Link to="/compare" className="p-7 rounded-3xl bg-white border border-slate-200/80 hover:border-violet-300 transition-all group">
                        <div className="w-12 h-12 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center mb-4">
                            <Scale className="w-6 h-6" />
                        </div>
                        <h3 className="text-xl font-bold text-slate-900 mb-2 group-hover:text-violet-700 transition-colors">
                            Side-by-Side Prices
                        </h3>
                        <p className="text-sm text-slate-500 leading-relaxed">
                            View Amazon and Flipkart sample prices together with the cheaper store and exact saving highlighted.
                        </p>
                    </Link>

                    <Link to="/compare?sort=savings" className="p-7 rounded-3xl bg-white border border-slate-200/80 hover:border-emerald-300 transition-all group">
                        <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
                            <TrendingDown className="w-6 h-6" />
                        </div>
                        <h3 className="text-xl font-bold text-slate-900 mb-2 group-hover:text-emerald-700 transition-colors">
                            Filter &amp; Sort by Saving
                        </h3>
                        <p className="text-sm text-slate-500 leading-relaxed">
                            Filter by category or price range, and sort by lowest price, highest price, or biggest price difference.
                        </p>
                    </Link>

                    <Link to="/dashboard" className="p-7 rounded-3xl bg-white border border-slate-200/80 hover:border-rose-300 transition-all group">
                        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mb-4">
                            <Heart className="w-6 h-6" />
                        </div>
                        <h3 className="text-xl font-bold text-slate-900 mb-2 group-hover:text-rose-600 transition-colors">
                            Personal Wishlist
                        </h3>
                        <p className="text-sm text-slate-500 leading-relaxed">
                            Create an account to save products to your per-user wishlist stored securely in MySQL.
                        </p>
                    </Link>
                </div>

                <div className="text-center mt-12">
                    <Link
                        to="/compare"
                        className="inline-flex items-center gap-2 h-12 px-7 rounded-full bg-slate-900 text-white text-sm font-bold hover:bg-violet-700 transition-colors"
                    >
                        <ShoppingBag className="w-4 h-4" />
                        Browse All {stats?.total_products || ""} Products
                    </Link>
                </div>
            </section>

            <Footer />
        </div>
    );
}
