import React, { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
    Search,
    Filter,
    AlertCircle,
    Loader2,
    RotateCcw,
    SlidersHorizontal,
} from "lucide-react";

import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ProductCard } from "../components/cards/ProductCard";
import { Footer } from "../components/navigation/Footer";
import { apiRequest, formatINR } from "../services/api";

export function PriceComparisonPage() {
    const [searchParams, setSearchParams] = useSearchParams();

    const [queryInput, setQueryInput] = useState(searchParams.get("q") || "");
    const [category, setCategory] = useState(searchParams.get("category") || "All");
    const [minPrice, setMinPrice] = useState(searchParams.get("minPrice") || "");
    const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") || "");
    const [sort, setSort] = useState(searchParams.get("sort") || "lowest");

    const [categories, setCategories] = useState([]);
    const [products, setProducts] = useState([]);
    const [suggestedProducts, setSuggestedProducts] = useState([]);
    const [searchMeta, setSearchMeta] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Autocomplete suggestions dropdown state
    const [dropdownItems, setDropdownItems] = useState([]);
    const [showDropdown, setShowDropdown] = useState(false);
    const searchBoxRef = useRef(null);

    useEffect(() => {
        apiRequest("/api/categories")
            .then((data) => setCategories(Array.isArray(data) ? data : []))
            .catch(() => {});
    }, []);

    // Close dropdown on outside click
    useEffect(() => {
        const onClickOutside = (e) => {
            if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
                setShowDropdown(false);
            }
        };
        document.addEventListener("mousedown", onClickOutside);
        return () => document.removeEventListener("mousedown", onClickOutside);
    }, []);

    // Debounced /api/suggest fetch
    useEffect(() => {
        const trimmed = queryInput.trim();
        if (trimmed.length < 2 || /^https?:\/\//i.test(trimmed)) {
            setDropdownItems([]);
            return;
        }

        const timer = setTimeout(() => {
            apiRequest(`/api/suggest?q=${encodeURIComponent(trimmed)}`)
                .then((data) => {
                    setDropdownItems(Array.isArray(data) ? data : []);
                })
                .catch(() => setDropdownItems([]));
        }, 180);

        return () => clearTimeout(timer);
    }, [queryInput]);

    const fetchProducts = useCallback(async (paramsObj) => {
        setLoading(true);
        setError("");
        setSearchMeta(null);
        setSuggestedProducts([]);

        const qs = new URLSearchParams();
        if (paramsObj.q && paramsObj.q.trim()) qs.set("q", paramsObj.q.trim());
        if (paramsObj.category && paramsObj.category !== "All") qs.set("category", paramsObj.category);
        if (paramsObj.minPrice !== "") qs.set("minPrice", paramsObj.minPrice);
        if (paramsObj.maxPrice !== "") qs.set("maxPrice", paramsObj.maxPrice);
        if (paramsObj.sort) qs.set("sort", paramsObj.sort);

        const isSearch = Boolean(paramsObj.q && paramsObj.q.trim());
        const endpoint = isSearch
            ? `/api/search?${qs.toString()}`
            : `/api/products?${qs.toString()}`;

        try {
            const data = await apiRequest(endpoint);
            if (isSearch && data && !Array.isArray(data)) {
                setProducts(Array.isArray(data.results) ? data.results : []);
                setSuggestedProducts(Array.isArray(data.suggestions) ? data.suggestions : []);
                setSearchMeta({
                    match_type: data.match_type,
                    fallback_category: data.fallback_category,
                    is_url: data.is_url,
                    extracted_query: data.extracted_query,
                    not_in_catalog: data.not_in_catalog,
                });
            } else {
                setProducts(Array.isArray(data) ? data : []);
            }
        } catch (err) {
            setProducts([]);
            setError(err.message || "Failed to load products.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const q = searchParams.get("q") || "";
        const cat = searchParams.get("category") || "All";
        const min = searchParams.get("minPrice") || "";
        const max = searchParams.get("maxPrice") || "";
        const s = searchParams.get("sort") || "lowest";

        setQueryInput(q);
        setCategory(cat);
        setMinPrice(min);
        setMaxPrice(max);
        setSort(s);

        fetchProducts({ q, category: cat, minPrice: min, maxPrice: max, sort: s });
    }, [searchParams, fetchProducts]);

    const applyParams = (overrides = {}) => {
        const next = {
            q: queryInput.trim(),
            category,
            minPrice,
            maxPrice,
            sort,
            ...overrides,
        };
        const qs = new URLSearchParams();
        if (next.q) qs.set("q", next.q);
        if (next.category && next.category !== "All") qs.set("category", next.category);
        if (next.minPrice !== "") qs.set("minPrice", next.minPrice);
        if (next.maxPrice !== "") qs.set("maxPrice", next.maxPrice);
        if (next.sort && next.sort !== "lowest") qs.set("sort", next.sort);
        setSearchParams(qs);
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        setShowDropdown(false);
        applyParams();
    };

    const handleSelectSuggestion = (name) => {
        setQueryInput(name);
        setShowDropdown(false);
        applyParams({ q: name });
    };

    const handleReset = () => {
        setQueryInput("");
        setCategory("All");
        setMinPrice("");
        setMaxPrice("");
        setSort("lowest");
        setDropdownItems([]);
        setShowDropdown(false);
        setSearchParams({});
    };

    return (
        <div className="relative min-h-screen overflow-hidden pt-28 pb-12 bg-[#f8fafc]">
            {/* Ambient Glow */}
            <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-violet-500/10 blur-[180px] rounded-full -z-10 pointer-events-none" />
            <div className="absolute bottom-0 right-0 w-[450px] h-[450px] bg-cyan-400/10 blur-[160px] rounded-full -z-10 pointer-events-none" />

            <div className="container mx-auto px-4 md:px-6">
                {/* HERO */}
                <div className="max-w-3xl mx-auto text-center mb-10">
                    <motion.div
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4 }}
                    >
                        <Badge
                            variant="outline"
                            className="mb-4 py-1 px-4 border-amber-300 bg-amber-50 text-amber-700 rounded-full font-semibold"
                        >
                            Sample Prices — Not Live Data
                        </Badge>

                        <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 mb-3">
                            Compare{" "}
                            <span className="bg-gradient-to-r from-violet-600 via-purple-500 to-cyan-500 bg-clip-text text-transparent">
                                Amazon &amp; Flipkart
                            </span>
                        </h1>

                        <p className="text-sm sm:text-base text-slate-500">
                            Search, filter by category or price, or paste an Amazon / Flipkart product URL.
                        </p>
                    </motion.div>
                </div>

                {/* SEARCH BAR WITH SUGGESTIONS DROPDOWN */}
                <div ref={searchBoxRef} className="max-w-3xl mx-auto mb-10 relative">
                    <form
                        onSubmit={handleSearchSubmit}
                        className="flex flex-col sm:flex-row gap-2 p-2 rounded-3xl sm:rounded-full border border-slate-200 bg-white shadow-[0_8px_24px_rgba(0,0,0,0.06)]"
                    >
                        <div className="flex items-center flex-1 px-4 h-12">
                            <Search className="w-5 h-5 text-slate-400 mr-3 shrink-0" />
                            <Input
                                placeholder="Search products or paste Amazon / Flipkart URL..."
                                value={queryInput}
                                onFocus={() => setShowDropdown(true)}
                                onChange={(e) => {
                                    setQueryInput(e.target.value);
                                    setShowDropdown(true);
                                }}
                                className="flex-1 border-0 bg-transparent text-slate-900 placeholder:text-slate-400 text-sm sm:text-base focus-visible:ring-0 shadow-none px-0"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={loading}
                            className="h-12 px-7 rounded-2xl sm:rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 text-white font-bold text-sm hover:opacity-95 transition-opacity disabled:opacity-70 shrink-0"
                        >
                            {loading ? "Searching..." : "Search"}
                        </button>
                    </form>

                    {/* Suggestions Dropdown */}
                    {showDropdown && dropdownItems.length > 0 && (
                        <div className="absolute left-0 right-0 mt-2 rounded-2xl border border-slate-200 bg-white shadow-xl z-40 overflow-hidden divide-y divide-slate-100">
                            {dropdownItems.map((item) => (
                                <button
                                    key={item.product_id}
                                    type="button"
                                    onClick={() => handleSelectSuggestion(item.product_name)}
                                    className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-violet-50/70 transition-colors"
                                >
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold text-slate-900 truncate">
                                            {item.product_name}
                                        </p>
                                        <p className="text-xs text-slate-500">
                                            {item.brand} • {item.category_name}
                                        </p>
                                    </div>
                                    <span className="text-xs font-bold text-emerald-700 shrink-0">
                                        {formatINR(item.best_price)}
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* CONTENT GRID */}
                <div className="grid lg:grid-cols-12 gap-6 items-start">
                    {/* FILTERS SIDEBAR */}
                    <div className="lg:col-span-3">
                        <Card className="p-5 rounded-3xl bg-white/90 border border-slate-200/80 backdrop-blur-xl lg:sticky lg:top-24">
                            <div className="flex items-center justify-between mb-5">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-9 h-9 rounded-xl bg-violet-50 flex items-center justify-center">
                                        <Filter className="w-4 h-4 text-violet-600" />
                                    </div>
                                    <h2 className="font-black text-base text-slate-900">Filters</h2>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleReset}
                                    className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-violet-600"
                                >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    Reset
                                </button>
                            </div>

                            {/* Category */}
                            <div className="mb-5">
                                <label
                                    htmlFor="category-filter"
                                    className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2"
                                >
                                    Category
                                </label>
                                <select
                                    id="category-filter"
                                    value={category}
                                    onChange={(e) => {
                                        setCategory(e.target.value);
                                        applyParams({ category: e.target.value });
                                    }}
                                    className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                                >
                                    <option value="All">All Categories</option>
                                    {categories.map((cat) => (
                                        <option key={cat.category_id} value={cat.category_name}>
                                            {cat.category_name} ({cat.product_count})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Price Range */}
                            <div className="mb-5">
                                <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">
                                    Price Range (₹)
                                </span>
                                <div className="grid grid-cols-2 gap-2">
                                    <Input
                                        type="number"
                                        min="0"
                                        placeholder="Min"
                                        value={minPrice}
                                        onChange={(e) => setMinPrice(e.target.value)}
                                        className="h-10 rounded-xl border-slate-200 bg-slate-50 text-sm"
                                    />
                                    <Input
                                        type="number"
                                        min="0"
                                        placeholder="Max"
                                        value={maxPrice}
                                        onChange={(e) => setMaxPrice(e.target.value)}
                                        className="h-10 rounded-xl border-slate-200 bg-slate-50 text-sm"
                                    />
                                </div>
                                <Button
                                    type="button"
                                    onClick={() => applyParams()}
                                    className="w-full mt-2.5 h-10 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-violet-700"
                                >
                                    Apply Price Filter
                                </Button>
                            </div>

                            {/* Sort */}
                            <div>
                                <label
                                    htmlFor="sort-filter"
                                    className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2"
                                >
                                    Sort By
                                </label>
                                <div className="relative flex items-center">
                                    <SlidersHorizontal className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                                    <select
                                        id="sort-filter"
                                        value={sort}
                                        onChange={(e) => {
                                            setSort(e.target.value);
                                            applyParams({ sort: e.target.value });
                                        }}
                                        className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                                    >
                                        <option value="lowest">Lowest Price First</option>
                                        <option value="highest">Highest Price First</option>
                                        <option value="savings">Biggest Saving First</option>
                                        <option value="name">Name (A–Z)</option>
                                    </select>
                                </div>
                            </div>
                        </Card>
                    </div>

                    {/* RESULTS */}
                    <div className="lg:col-span-9">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-1">
                            <p className="text-sm font-bold text-slate-700">
                                {loading
                                    ? "Loading products..."
                                    : `${products.length} product${products.length === 1 ? "" : "s"} found`}
                            </p>
                            <span className="text-xs font-semibold text-amber-700">
                                Showing sample prices in INR (₹)
                            </span>
                        </div>

                        {/* Subtle search match context */}
                        {!loading && searchMeta && (searchMeta.is_url || searchMeta.match_type === "fuzzy" || searchMeta.match_type === "category_fallback") && (
                            <p className="text-xs text-slate-500 mb-4 px-1">
                                {searchMeta.is_url && searchMeta.extracted_query
                                    ? `Extracted from URL: "${searchMeta.extracted_query}"`
                                    : searchMeta.match_type === "fuzzy"
                                        ? "Showing closest typo-tolerant matches."
                                        : searchMeta.match_type === "category_fallback"
                                            ? `Showing matches in category "${searchMeta.fallback_category}".`
                                            : ""}
                            </p>
                        )}

                        {error && (
                            <Card className="p-6 rounded-3xl border border-red-200 bg-red-50 flex items-center gap-3 text-red-600 mb-6">
                                <AlertCircle className="w-5 h-5 shrink-0" />
                                <p className="text-sm font-medium">{error}</p>
                            </Card>
                        )}

                        {loading ? (
                            <Card className="p-16 rounded-3xl border border-slate-200 bg-white flex flex-col items-center justify-center gap-3 text-slate-500">
                                <Loader2 className="w-7 h-7 animate-spin text-violet-600" />
                                <p className="text-sm font-medium">Loading comparison results...</p>
                            </Card>
                        ) : !error && products.length === 0 ? (
                            <div className="space-y-6">
                                <Card className="p-10 rounded-3xl border border-slate-200 bg-white text-center">
                                    <h3 className="text-lg font-black text-slate-900 mb-2">
                                        Not in demo catalog
                                    </h3>
                                    <p className="text-sm text-slate-500 mb-5">
                                        We couldn&rsquo;t find a match in our sample catalog. Try one of the suggested products below.
                                    </p>
                                    <Button
                                        type="button"
                                        onClick={handleReset}
                                        className="h-10 px-6 rounded-full bg-violet-600 text-white text-sm font-bold hover:bg-violet-700"
                                    >
                                        Show All Products
                                    </Button>
                                </Card>

                                {suggestedProducts.length > 0 && (
                                    <div>
                                        <p className="text-xs font-black uppercase tracking-widest text-slate-400 mb-3 px-1">
                                            Suggested Products
                                        </p>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                            {suggestedProducts.slice(0, 6).map((product, idx) => (
                                                <ProductCard key={product.product_id} product={product} index={idx} />
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-2 gap-5">
                                {products.map((product, idx) => (
                                    <ProductCard key={product.product_id} product={product} index={idx} />
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <Footer />
        </div>
    );
}
