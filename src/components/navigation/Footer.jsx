import React from "react";
import { Link } from "react-router-dom";
import { TrendingDown } from "lucide-react";

export function Footer() {
    return (
        <footer className="relative mt-20 overflow-hidden border-t border-slate-200/80 bg-white/60 backdrop-blur-xl">
            <div className="relative container mx-auto px-4 md:px-6 py-12">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
                    <div>
                        <Link to="/" className="inline-flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 via-purple-500 to-indigo-500 flex items-center justify-center">
                                <TrendingDown className="w-5 h-5 text-white" />
                            </div>
                            <span className="text-2xl font-black tracking-tight bg-gradient-to-r from-violet-600 via-purple-500 to-cyan-500 bg-clip-text text-transparent">
                                PricePeak
                            </span>
                        </Link>
                        <p className="mt-3 text-sm text-slate-500 max-w-md">
                            Compare Amazon and Flipkart sample prices side by side, spot the cheaper
                            platform, and save products to your personal wishlist.
                        </p>
                    </div>

                    <nav className="flex flex-wrap items-center gap-6 text-sm font-semibold text-slate-600">
                        <Link to="/" className="hover:text-violet-600 transition-colors">
                            Home
                        </Link>
                        <Link to="/compare" className="hover:text-violet-600 transition-colors">
                            Compare Prices
                        </Link>
                        <Link to="/dashboard" className="hover:text-violet-600 transition-colors">
                            Wishlist
                        </Link>
                        <Link to="/auth" className="hover:text-violet-600 transition-colors">
                            Sign In
                        </Link>
                    </nav>
                </div>

                <div className="mt-8 pt-6 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
                    <p>© {new Date().getFullYear()} PricePeak. All prices shown are sample prices.</p>
                    <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 font-semibold">
                        Sample Prices Only — Not Live
                    </span>
                </div>
            </div>
        </footer>
    );
}
