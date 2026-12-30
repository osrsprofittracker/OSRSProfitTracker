import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Archive, BarChart3, Eye, FolderPlus, LogOut, Package, PackagePlus, ShoppingCart, TrendingDown } from 'lucide-react';
import HomePage from './pages/HomePage';
import HistoryPage from './pages/HistoryPage';
import GraphsPage from './pages/GraphsPage';
import AnalyticsPage from './pages/AnalyticsPage';
import NonGEAnalyticsPage from './pages/NonGEAnalyticsPage';
import WatchlistPage from './pages/WatchlistPage';
import NonGEPage from './pages/NonGEPage';
import { supabase } from './lib/supabase';
import { useGPTradedStats } from './hooks/useGPTradedStats';
import { useStockNotes } from './hooks/useStockNotes.js';
import { useSettings } from './hooks/useSettings';
import { useNotificationSettings } from './hooks/useNotificationSettings';
import { useGEData } from './contexts/GEDataContext';
import { TradeProvider } from './contexts/TradeContext';
import { NonGEProvider } from './contexts/NonGEContext';
import { ModalProvider, useModal } from './contexts/ModalContext';
import { UIStateProvider, useUIState, useHighlight } from './contexts/UIStateContext';
import { StocksProvider, useStocksContext } from './contexts/StocksContext';
import { TransactionsProvider, useTransactionsContext } from './contexts/TransactionsContext';
import { CategoriesProvider, useCategoriesContext } from './contexts/CategoriesContext';
import { ProfitsProvider, useProfitsContext } from './contexts/ProfitsContext';
import { MilestonesProvider, useMilestonesContext } from './contexts/MilestonesContext';
import { ProfitHistoryProvider, useProfitHistoryContext } from './contexts/ProfitHistoryContext';
import { useNotifications } from './hooks/useNotifications';
import { useOSRSNews } from './hooks/useOSRSNews';
import { useJmodComments } from './hooks/useJmodComments';
import CategoryQuickNav from './components/CategoryQuickNav';
import MilestoneProgressBar from './components/MilestoneProgressBar';
import Footer from './components/Footer';
import Header from './components/Header';
import NotificationCenter from './components/NotificationCenter';
import AltAccountTimer from './components/AltAccountTimer';
import CategorySection from './components/CategorySection';
import TradeStatusStrip from './components/TradeStatusStrip';
import ModalManager from './components/ModalManager';
import { CURRENT_VERSION } from './data/changelog';
import { usePriceAlerts } from './hooks/usePriceAlerts';
import { usePriceAlertChecker } from './hooks/usePriceAlertChecker';
import { useWatchlist } from './hooks/useWatchlist';
import { useWatchlistAlertChecker } from './hooks/useWatchlistAlertChecker';
import { useNonGECategories } from './hooks/useNonGECategories';
import { useNonGECustomItems } from './hooks/useNonGECustomItems';
import { useNonGEStocks } from './hooks/useNonGEStocks';
import { useNonGETradeHandlers } from './hooks/useNonGETradeHandlers';
import { useMoveToNonGE } from './hooks/useMoveToNonGE';
import GlobalSearch from './components/GlobalSearch';
import { NON_GE_DEFAULT_CATEGORIES } from './data/nonGeCatalog';

import {
  STORAGE_KEY,
  DUMP_PROFIT_KEY,
  CATEGORIES_KEY,
  DEFAULT_STOCKS,
  DEFAULT_CATEGORIES,
  DEFAULT_VISIBLE_COLUMNS
} from './utils/constants';
import { getNextLocalMidnight } from './utils/localPeriods';
import { useModalHandlers } from './hooks/useModalHandlers';
import { useNavigation } from './hooks/useNavigation';

export default function MainApp(props) {
  const userId = props.session.user.id;
  return (
    <ModalProvider>
      <StocksProvider userId={userId}>
        <TransactionsProvider userId={userId}>
          <CategoriesProvider userId={userId}>
            <ProfitsProvider userId={userId}>
              <MilestonesProvider userId={userId}>
                <ProfitHistoryProvider userId={userId}>
                  <UIStateProvider userId={userId}>
                    <MainAppInner {...props} />
                  </UIStateProvider>
                </ProfitHistoryProvider>
              </MilestonesProvider>
            </ProfitsProvider>
          </CategoriesProvider>
        </TransactionsProvider>
      </StocksProvider>
    </ModalProvider>
  );
}

function MainAppInner({ session, onLogout }) {
  const userId = session.user.id;
  const userEmail = session.user.email;
  const [milestoneBoundaryTick, setMilestoneBoundaryTick] = useState(0);
  const {
    tradeMode,
    setTradeMode,
    collapsedCategories,
    setCollapsedCategories,
    milestoneProgress,
    setMilestoneProgress,
    calculateMilestoneProgress,
    firedTimerNotifs,
    saveFiredTimers,
  } = useUIState();
  const { highlightedRows, highlightRow } = useHighlight();
  const { gePrices, geMapping, geIconMap, membershipMap, mappingLoading } = useGEData();

  const switchTradeMode = (mode) => {
    refetch();
    fetchCategories();
    setTradeMode(mode);
  };
  const { stocks, allStocks, loading: stocksLoading, updateStock, deleteStock, deleteStockRowOnly, refetch, reorderStocks, archiveStock, restoreStock, fetchArchivedStocks } = useStocksContext();
  const { categories, loading: categoriesLoading, addCategory, deleteCategory, updateCategory, fetchCategories, reorderCategories } = useCategoriesContext();
  const {
    transactions, loading: transactionsLoading, addTransaction, refetch: refetchTransactions,
    loadFullHistory: loadFullTransactions,
    fullHistoryLoading: fullTransactionsLoading,
    historyScope: transactionHistoryScope,
    pagedTransactions, pagedLoading, totalCount, totalPages,
    page, pageSize, filters, historySource, changeHistorySource,
    historyProfitTypes, changeHistoryProfitTypes,
    goToPage, changePageSize, applyFilters, initPaged,
    sortConfig: historySortConfig, applySort, resetPaged, undoTransaction
  } = useTransactionsContext();
 const { stats: gpTradedStats, loading: gpStatsLoading, refetch: refetchGPStats } = useGPTradedStats(userId);
  const { notes: stockNotes, loading: notesLoading, saveNote, deleteNote, refetch: refetchStockNotes } = useStockNotes(userId);
  const { settings, loading: settingsLoading, updateSettings } = useSettings(userId);
  const { notificationPreferences, updateNotificationPreference, loading: notificationSettingsLoading } = useNotificationSettings(userId);
  const { profits, loading: profitsLoading, updateProfit } = useProfitsContext();
  const {
    profitHistory,
    loading: profitHistoryLoading,
    addProfitEntry,
    refetch: refetchProfitHistory,
    loadFullHistory: loadFullProfitHistory,
    fullHistoryLoading: fullProfitHistoryLoading,
    historyScope: profitHistoryScope
  } = useProfitHistoryContext();
  const { milestones, milestoneHistory, loading: milestonesLoading, updateMilestone, recordMilestoneAchievement, recordCompletedPeriods, PRESET_GOALS } = useMilestonesContext();
  const { alerts: priceAlerts, allAlerts: allPriceAlerts, loading: priceAlertsLoading, saveAlert: savePriceAlert, dismissAlert: dismissPriceAlert, deactivateAlert: deactivatePriceAlert, updateLastChecked: updatePriceAlertLastChecked, refetch: refetchPriceAlerts } = usePriceAlerts(userId);
  const {
    watchlistItems,
    loading: watchlistLoading,
    isReordering: watchlistReordering,
    addWatchlistItem,
    updateWatchlistItem,
    deleteWatchlistItem,
    reorderWatchlistItems,
    refetch: refetchWatchlist
  } = useWatchlist(userId);
  const {
    categories: nonGECategories,
    loading: nonGECategoriesLoading,
    fetchCategories: fetchNonGECategories,
    addCategory: addNonGECategory,
    updateCategory: updateNonGECategory,
    deleteCategory: deleteNonGECategory,
    reorderCategories: reorderNonGECategories,
    ensureDefaultCategories: ensureNonGEDefaultCategories,
  } = useNonGECategories(userId);
  const {
    customItems: nonGECustomItems,
    loading: nonGECustomItemsLoading,
    fetchCustomItems: fetchNonGECustomItems,
    addCustomItem: addNonGECustomItem,
  } = useNonGECustomItems(userId);
  const {
    stocks: nonGEStocks,
    allStocks: nonGEAllStocks,
    loading: nonGEStocksLoading,
    addStock: addNonGEStock,
    updateStock: updateNonGEStock,
    archiveStock: archiveNonGEStock,
    restoreStock: restoreNonGEStock,
    fetchArchivedStocks: fetchNonGEArchivedStocks,
    reorderStocks: reorderNonGEStocks,
    refetch: refetchNonGEStocks,
  } = useNonGEStocks(userId);

  // Destructure profits
  const { dumpProfit, referralProfit, bondsProfit, activeFlippingProfit } = profits;

  // Destructure settings
  const { numberFormat, visibleColumns, visibleProfits, altAccountTimer, showCategoryStats,
          showUnrealisedProfitStats, showCategoryUnrealisedProfit, notificationVolume } = settings;
  // Local UI state
  const {
    currentPage,
    graphItemId,
    navigateToPage,
    toggleCategory,
    expandCategory,
    handleQuickNavNavigate,
    handleNotificationNavigate,
  } = useNavigation({
    refetch,
    fetchCategories,
    refetchGPStats,
    refetchProfitHistory,
    refetchNonGEStocks,
    fetchNonGECategories,
    fetchNonGECustomItems,
    applyFilters,
    stocks,
    categories
  });
  const initialTabParam = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('tab');
  }, [currentPage]);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
  const [currentTime, setCurrentTime] = useState(Date.now());
  const dataLoaded = !stocksLoading && !categoriesLoading && !transactionsLoading && !notesLoading && !settingsLoading && !profitsLoading && !milestonesLoading && !profitHistoryLoading && !gpStatsLoading;

  const [selectedMilestonePeriod, setSelectedMilestonePeriod] = useState('day');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [nonGEArchivedStocks, setNonGEArchivedStocks] = useState([]);
  const [nonGEArchivedLoading, setNonGEArchivedLoading] = useState(false);
  const [nonGEStockToArchive, setNonGEStockToArchive] = useState(null);
  const [moveToNonGESummary, setMoveToNonGESummary] = useState({ transactionCount: 0 });
  const [moveToNonGESummaryLoading, setMoveToNonGESummaryLoading] = useState(false);
  const userDropdownRef = useRef(null);
  const userMenuOpenRef = useRef(false);
  const ignoreNextUserMenuClickRef = useRef(false);

  // Modal context
  const { openModal, closeModal, selectedStock, setSelectedStock, selectedCategory, setSelectedCategory, newStockCategory, setNewStockCategory, setSelectedAlertItem } = useModal();

  // Price alert handlers
  const handleOpenPriceAlert = (stockOrItem) => {
    const itemId = stockOrItem.itemId ?? null;
    const itemName = stockOrItem.itemName ?? stockOrItem.name;
    const defaultHighThreshold = stockOrItem.defaultHighThreshold ?? null;
    const defaultLowThreshold = stockOrItem.defaultLowThreshold ?? null;
    if (!itemId) return;
    openModal('priceAlert', { alertItem: { itemId, itemName, defaultHighThreshold, defaultLowThreshold } });
  };

  const handleSavePriceAlert = async (itemId, itemName, highThreshold, lowThreshold) => {
    await savePriceAlert(itemId, itemName, highThreshold, lowThreshold);
    closeModal('priceAlert');
  };

  const handleDeletePriceAlert = async (alertId) => {
    await dismissPriceAlert(alertId);
    closeModal('priceAlert');
  };

  const handleAddWatchlistItem = async (item) => {
    const success = await addWatchlistItem(item);
    if (success) {
      await refetchWatchlist();
    }
    return success;
  };

  const handleUpdateWatchlistItem = async (id, updates) => {
    const success = await updateWatchlistItem(id, updates);
    if (success) {
      await refetchWatchlist();
    }
    return success;
  };

  const handleDeleteWatchlistItem = async (id) => {
    const success = await deleteWatchlistItem(id);
    if (success) {
      await refetchWatchlist();
    }
    return success;
  };

  const handleQuickAddWatchlistFromGraphs = async (item) => {
    if (!item?.itemId || !item?.itemName) return false;

    const alreadyTracked = watchlistItems.some(w => w.itemId === item.itemId);
    if (alreadyTracked) return true;

    let targetBuyPrice = item.targetBuyPrice ?? null;
    let targetSellPrice = item.targetSellPrice ?? null;

    // Only auto-generate defaults when caller doesn't provide any target.
    if (!targetBuyPrice && !targetSellPrice) {
      const livePrice = gePrices[item.itemId];
      const fallbackBuy = livePrice?.low != null ? Math.max(1, Math.floor(livePrice.low * 0.98)) : null;
      const fallbackSell = livePrice?.high != null ? Math.max(1, Math.ceil(livePrice.high * 1.02)) : null;
      targetBuyPrice = fallbackBuy;
      targetSellPrice = fallbackSell;
    }


    const success = await addWatchlistItem({
      itemId: item.itemId,
      itemName: item.itemName,
      targetBuyPrice,
      targetSellPrice,
      notes: item.notes ?? '',
    });

    if (success) {
      await refetchWatchlist();
    }

    return success;
  };

  const handleConvertWatchlistToStock = async (watchlistItem) => {
    const targetStock = allStocks.find(stock => stock.itemId === watchlistItem.itemId && !stock.archived);
    const mappedItem = geMapping.find(item => item.id === watchlistItem.itemId);
    const defaultLimit4h = mappedItem?.limit || 0;

    if (!targetStock) {
      navigateToPage('trade');
      openModal('newStock', {
        newStockCategory: 'Uncategorized',
        newStockPreset: {
          itemId: watchlistItem.itemId,
          itemName: watchlistItem.itemName,
          limit4h: defaultLimit4h,
          openBuyAfterCreate: true,
        }
      });
      return true;
    }

    navigateToPage('trade');
    openModal('buy', { stock: targetStock });
    return true;
  };

  // Notifications
  const {
    notifications,
    unreadCount,
    addNotification,
    markAsRead,
    markAllAsRead,
    dismissNotification,
    clearAll: clearAllNotifications,
  } = useNotifications(notificationPreferences, userId, notificationVolume);

  const { newsItems } = useOSRSNews();
  const { jmodComments } = useJmodComments();

  usePriceAlertChecker({
    alerts: priceAlerts,
    gePrices,
    addNotification,
    deactivateAlert: deactivatePriceAlert,
    updateLastChecked: updatePriceAlertLastChecked,
  });

  useWatchlistAlertChecker({
    watchlistItems,
    gePrices,
    addNotification,
  });

  // Track which timer notifications have already fired to avoid duplicates
  const firedAltTimerNotif = useRef(false);
  const firedMilestoneNotifs = useRef(new Set(JSON.parse(localStorage.getItem(`osrs_fired_milestones_${userId}`) || '[]')));
  const seenNewsGuids = useRef(new Set(JSON.parse(localStorage.getItem(`osrs_seen_news_${userId}`) || '[]')));
  const seenJmodIds = useRef(new Set(JSON.parse(localStorage.getItem(`osrs_seen_jmod_${userId}`) || '[]')));
  const timerNotifsInitialized = useRef(false);
  const altTimerNotifInitialized = useRef(false);
  const milestoneNotifsInitialized = useRef(false);
  const newsNotifsInitialized = useRef(localStorage.getItem(`osrs_news_initialized_${userId}`) === 'true');
  const jmodNotifsInitialized = useRef(localStorage.getItem(`osrs_jmod_initialized_${userId}`) === 'true');
  const timerTimeoutsRef = useRef(new Map());

  // Save when app closes
  useEffect(() => {
    const handleBeforeUnload = () => {
      localStorage.setItem(`osrs_last_closed_${userId}`, Date.now().toString());
      saveFiredTimers();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [saveFiredTimers]);

  // Timer update
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    userMenuOpenRef.current = userMenuOpen;
  }, [userMenuOpen]);

  useEffect(() => {
    function handleMouseDownOutside(event) {
      if (!userMenuOpenRef.current) return;
      if (userDropdownRef.current && !userDropdownRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', handleMouseDownOutside, true);
    return () => document.removeEventListener('mousedown', handleMouseDownOutside, true);
  }, []);

  // Detect timer expirations for notifications
  useEffect(() => {
    if (!stocks || stocks.length === 0) return;
    const now = Date.now();

    // On first run, initialize timers
    if (!timerNotifsInitialized.current) {
      timerNotifsInitialized.current = true;

      // Check if app was closed > 4 hours
      const lastClosedTime = localStorage.getItem(`osrs_last_closed_${userId}`);
      const closedTimeMs = lastClosedTime ? parseInt(lastClosedTime) : 0;
      const closedDuration = closedTimeMs ? now - closedTimeMs : 0;
      const fourHours = 4 * 60 * 60 * 1000;
      const shouldCheckExpiredTimers = closedTimeMs > 0 && closedDuration <= fourHours;

      // Notify only for timers that expired WHILE offline, not old expired timers
      if (shouldCheckExpiredTimers) {
        stocks.forEach(stock => {
          if (
            stock.timerEndTime &&
            stock.timerEndTime > closedTimeMs && // Timer was active when we closed
            stock.timerEndTime <= now && // But expired while we were offline
            !firedTimerNotifs.current.has(stock.id)
          ) {
            firedTimerNotifs.current.add(stock.id);
            addNotification('limitTimer', `${stock.name}: GE buy limit reset`, { page: 'trade', stockId: stock.id });
          }
        });
      }

      // Seed all currently-expired timers as already notified (to avoid spam)
      stocks.forEach(stock => {
        if (stock.timerEndTime && stock.timerEndTime <= now) {
          firedTimerNotifs.current.add(stock.id);
        }
      });

      saveFiredTimers();

      // Set up timeouts for active timers
      stocks.forEach(stock => {
        if (stock.timerEndTime && stock.timerEndTime > now) {
          const timeUntilExpiry = stock.timerEndTime - now;
          const timeoutId = setTimeout(() => {
            if (!firedTimerNotifs.current.has(stock.id)) {
              firedTimerNotifs.current.add(stock.id);
              addNotification('limitTimer', `${stock.name}: GE buy limit reset`, { page: 'trade', stockId: stock.id });
              saveFiredTimers();
            }
          }, timeUntilExpiry);
          timerTimeoutsRef.current.set(stock.id, timeoutId);
        }
      });

      return;
    }

    // Update timeouts: clear deleted stocks, add new ones, update changed timers
    const currentStockIds = new Set(stocks.map(s => s.id));
    const trackedStockIds = timerTimeoutsRef.current.keys();

    // Clear timeouts for deleted stocks
    for (const stockId of trackedStockIds) {
      if (!currentStockIds.has(stockId)) {
        clearTimeout(timerTimeoutsRef.current.get(stockId));
        timerTimeoutsRef.current.delete(stockId);
      }
    }

    // Update or create timeouts for active timers
    stocks.forEach(stock => {
      if (stock.timerEndTime && stock.timerEndTime > now) {
        const timeUntilExpiry = stock.timerEndTime - now;

        // Clear old timeout if timer was reset
        if (timerTimeoutsRef.current.has(stock.id)) {
          clearTimeout(timerTimeoutsRef.current.get(stock.id));
        }

        const timeoutId = setTimeout(() => {
          if (!firedTimerNotifs.current.has(stock.id)) {
            firedTimerNotifs.current.add(stock.id);
            addNotification('limitTimer', `${stock.name}: GE buy limit reset`, { page: 'trade', stockId: stock.id });
            saveFiredTimers();
          }
        }, timeUntilExpiry);
        timerTimeoutsRef.current.set(stock.id, timeoutId);
      } else if (timerTimeoutsRef.current.has(stock.id)) {
        // Stock exists but timer expired or was cleared, remove the timeout
        clearTimeout(timerTimeoutsRef.current.get(stock.id));
        timerTimeoutsRef.current.delete(stock.id);
      }
    });

    // Cleanup only on unmount
    return () => {
      timerTimeoutsRef.current.forEach((timeoutId) => clearTimeout(timeoutId));
      timerTimeoutsRef.current.clear();
    };
  }, [stocks, addNotification, saveFiredTimers]);

  // Detect alt account timer expiration
  useEffect(() => {
    if (!altAccountTimer || firedAltTimerNotif.current) return;

    // On first run, seed if already expired (no notification)
    if (!altTimerNotifInitialized.current) {
      altTimerNotifInitialized.current = true;
      if (altAccountTimer <= Date.now()) {
        firedAltTimerNotif.current = true;
      }
      return;
    }

    if (altAccountTimer <= Date.now()) {
      firedAltTimerNotif.current = true;
      addNotification('altAccountTimer', 'Alt account timer is ready', { page: 'trade' });
    }
  }, [currentTime, altAccountTimer, addNotification]);

  useEffect(() => {
    const ensureUncategorizedExists = async () => {

      // Don't check categoriesLoading - let it run regardless
      console.log('Ensuring Uncategorized exists. Categories:');

      try {
        // Check database directly
        const { data, error } = await supabase
          .from('categories')
          .select('*')
          .eq('user_id', userId)
          .eq('name', 'Uncategorized');

        if (error) {
          console.error('Error checking for Uncategorized:', error);
          return;
        }

        const hasTrading = data?.some(c => c.is_investment === false);
        const hasInvestment = data?.some(c => c.is_investment === true);

        const toInsert = [];
        if (!hasTrading) toInsert.push({ name: 'Uncategorized', user_id: userId, is_investment: false, position: 0, created_at: new Date().toISOString() });
        if (!hasInvestment) toInsert.push({ name: 'Uncategorized', user_id: userId, is_investment: true, position: 0, created_at: new Date().toISOString() });
        for (const row of toInsert) {
          const { error: insertError } = await supabase
            .from('categories')
            .upsert(row, { onConflict: 'user_id,name,is_investment', ignoreDuplicates: true });

          if (insertError) {
            console.error('Error creating Uncategorized:', insertError);
          }
        }
      } catch (error) {
        console.error('Error in ensureUncategorizedExists:', error);
      }
    };

    // Only run once when userId changes
    if (userId) {
      ensureUncategorizedExists().then(() => fetchCategories());
    }
  }, [userId]); // Remove categoriesLoading and categories from dependencies
  // Helper functions
  const handleSort = (key) => {
    setSortConfig({
      key,
      direction: sortConfig.key === key && sortConfig.direction === 'asc' ? 'desc' : 'asc'
    });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    if (onLogout) {
      onLogout();
    }
  };

  useEffect(() => {
    if (!userId) return;
    ensureNonGEDefaultCategories(NON_GE_DEFAULT_CATEGORIES).catch(error => {
      console.error('Error ensuring Non-GE default categories:', error);
    });
  }, [userId, ensureNonGEDefaultCategories]);

  useEffect(() => {
    if (!userId) return;

    let timeoutId;
    let nextBoundary = getNextLocalMidnight();

    function scheduleNextRefresh() {
      window.clearTimeout(timeoutId);
      const delay = Math.max(0, nextBoundary.getTime() - Date.now());
      timeoutId = window.setTimeout(refreshAfterBoundary, delay);
    }

    function refreshAfterBoundary() {
      nextBoundary = getNextLocalMidnight();
      setMilestoneBoundaryTick(tick => tick + 1);
      scheduleNextRefresh();
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible' && Date.now() >= nextBoundary.getTime()) {
        refreshAfterBoundary();
      }
    }

    scheduleNextRefresh();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [userId]);

  useEffect(() => {
    if (!profitHistory || profitHistoryLoading) return;

    const newProgress = calculateMilestoneProgress();
    setMilestoneProgress(newProgress);

    // Check for milestone achievements and fire notifications
    const periods = ['day', 'week', 'month', 'year'];
    const periodLabels = { day: 'Daily', week: 'Weekly', month: 'Monthly', year: 'Yearly' };

    // On first run, seed already-achieved milestones without firing notifications
    if (!milestoneNotifsInitialized.current) {
      milestoneNotifsInitialized.current = true;
      let changed = false;
      periods.forEach(period => {
        const goal = milestones[period]?.goal;
        const enabled = milestones[period]?.enabled;
        if (enabled && goal && newProgress[period] >= goal) {
          const key = `${period}-${goal}`;
          if (!firedMilestoneNotifs.current.has(key)) {
            firedMilestoneNotifs.current.add(key);
            changed = true;
          }
        }
      });
      if (changed) {
        localStorage.setItem(`osrs_fired_milestones_${userId}`, JSON.stringify([...firedMilestoneNotifs.current]));
      }
    } else {
      let changed = false;
      periods.forEach(period => {
        const goal = milestones[period]?.goal;
        const enabled = milestones[period]?.enabled;
        if (enabled && goal && newProgress[period] >= goal) {
          const key = `${period}-${goal}`;
          if (!firedMilestoneNotifs.current.has(key)) {
            firedMilestoneNotifs.current.add(key);
            changed = true;
            addNotification('milestone', `${periodLabels[period]} milestone achieved!`, { page: 'home' });
          }
        }
      });
      if (changed) {
        localStorage.setItem(`osrs_fired_milestones_${userId}`, JSON.stringify([...firedMilestoneNotifs.current]));
      }
    }

    if (!milestonesLoading) {
      recordCompletedPeriods(profitHistory, milestones);
    }
  }, [
    profitHistory,
    profitHistoryLoading,
    milestones,
    milestonesLoading,
    milestoneBoundaryTick,
    calculateMilestoneProgress,
    setMilestoneProgress,
    recordCompletedPeriods,
    addNotification,
    userId
  ]);

  // OSRS News notification effect
  useEffect(() => {
    if (!newsItems || newsItems.length === 0) return;

    if (!newsNotifsInitialized.current) {
      newsNotifsInitialized.current = true;
      localStorage.setItem(`osrs_news_initialized_${userId}`, 'true');
      newsItems.forEach(item => seenNewsGuids.current.add(item.guid));
      localStorage.setItem(`osrs_seen_news_${userId}`, JSON.stringify([...seenNewsGuids.current]));
      return;
    }

    let changed = false;
    newsItems.forEach(item => {
      if (!seenNewsGuids.current.has(item.guid)) {
        seenNewsGuids.current.add(item.guid);
        changed = true;
        addNotification('osrsNews', item.title, { externalUrl: item.link });
      }
    });

    if (changed) {
      localStorage.setItem(`osrs_seen_news_${userId}`, JSON.stringify([...seenNewsGuids.current]));
    }
  }, [newsItems, addNotification, userId]);

  // Jmod Reddit notification effect
  useEffect(() => {
    if (!jmodComments || jmodComments.length === 0) return;

    if (!jmodNotifsInitialized.current) {
      jmodNotifsInitialized.current = true;
      localStorage.setItem(`osrs_jmod_initialized_${userId}`, 'true');
      jmodComments.forEach(c => seenJmodIds.current.add(c.id));
      localStorage.setItem(`osrs_seen_jmod_${userId}`, JSON.stringify([...seenJmodIds.current]));
      return;
    }

    let changed = false;
    jmodComments.forEach(c => {
      if (!seenJmodIds.current.has(c.id)) {
        seenJmodIds.current.add(c.id);
        changed = true;
        addNotification('jmodReddit', `${c.author}: ${c.body.slice(0, 80)}`, {
          externalUrl: `https://www.reddit.com${c.permalink}`,
        });
      }
    });

    if (changed) {
      localStorage.setItem(`osrs_seen_jmod_${userId}`, JSON.stringify([...seenJmodIds.current]));
    }
  }, [jmodComments, addNotification, userId]);

  useEffect(() => {
    const storageKey = `lastSeenVersion_${userId}`;
    const lastSeen = localStorage.getItem(storageKey);
    if (lastSeen !== CURRENT_VERSION) {
      openModal('changelog');
    }
  }, [userId]);

  const handleCloseChangelog = () => {
    localStorage.setItem(`lastSeenVersion_${userId}`, CURRENT_VERSION);
    closeModal('changelog');
  };


  const {
    isSubmitting,
    bulkSummaryData,
    isUndoing,
    undoResult,
    handleBuy,
    handleSell,
    handleBulkBuy,
    handleBulkSell,
    handleBulkUndo,
    handleBulkSummaryDone,
    handleRemoveStock,
    handleAdjust,
    handleDelete,
    handleAddStock,
    handleAddCategory,
    handleDeleteCategory,
    handleEditCategory,
    handleAddDumpProfit,
    handleAddReferralProfit,
    handleAddBondsProfit,
    handleAddActiveFlippingProfit,
    handleUpdateMilestone,
    archivedStocks,
    archivedLoading,
    stockToArchive,
    handleOpenArchive,
    handleArchive,
    handleConfirmArchive,
    handleRestore,
    refreshArchivedStocks,
  } = useModalHandlers();

  const {
    nonGETradeSubmitting,
    nonGEBulkSummaryData,
    nonGEBulkUndoing,
    nonGEBulkUndoResult,
    handleNonGEBuy,
    handleNonGESell,
    handleNonGEBulkBuy,
    handleNonGEBulkSell,
    handleNonGEBulkUndo,
    handleNonGEBulkSummaryDone,
    handleNonGERemove,
    handleNonGEAdjust,
    handleNonGESaveNotes,
  } = useNonGETradeHandlers({
    selectedStock,
    updateStock: updateNonGEStock,
    refetchStocks: refetchNonGEStocks,
    addTransaction,
    undoTransaction,
    addProfitEntry,
    closeModal,
    highlightRow,
  });

  const {
    moveSubmitting: moveToNonGESubmitting,
    moveError: moveToNonGEError,
    setMoveError: setMoveToNonGEError,
    fetchMoveSummary,
    moveToNonGE,
  } = useMoveToNonGE({
    userId,
    stockNotes,
    addNonGEStock,
    deleteStockRowOnly,
    refetchGEStocks: refetch,
    refetchNonGEStocks,
    refetchStockNotes,
    refetchTransactions,
    refetchProfitHistory,
    refetchPriceAlerts,
  });

  const handleInvestmentDateChange = async (stock, date) => {
    await updateStock(stock.id, { investmentStartDate: date });
    await refetch();
  };


  const handleSetAltTimer = async (days) => {
    const timerEndTime = Date.now() + (days * 24 * 60 * 60 * 1000);
    firedAltTimerNotif.current = false;
    await updateSettings({ altAccountTimer: timerEndTime });
    closeModal('altTimer');
  };

  const handleResetAltTimer = async () => {
    firedAltTimerNotif.current = false;
    await updateSettings({ altAccountTimer: null });
  };

  const handleSaveNotes = async (noteText) => {
    await saveNote(selectedStock.id, noteText);
    closeModal('notes');
  };

  const getNonGEDuplicateKey = (stockOrItem) => {
    if (stockOrItem.catalogItemKey) return `catalog:${stockOrItem.catalogItemKey}`;
    if (stockOrItem.customItemId) return `custom:${stockOrItem.customItemId}`;
    return null;
  };

  const handleAddNonGEItem = async (item) => {
    const duplicateKey = getNonGEDuplicateKey(item);
    const duplicate = duplicateKey && nonGEAllStocks.some(stock => getNonGEDuplicateKey(stock) === duplicateKey);

    if (duplicate) {
      alert('This Non-GE item already exists. Restore it from the archive if needed.');
      return null;
    }

    const created = await addNonGEStock({
      ...item,
      shares: 0,
      totalCost: 0,
      sharesSold: 0,
      totalCostSold: 0,
      totalCostBasisSold: 0,
    });

    if (created) {
      await refetchNonGEStocks();
      closeModal('nonGEAddItem');
    }

    return created;
  };

  const handleAddNonGECategory = async (name) => {
    const trimmedName = String(name || '').trim();
    if (!trimmedName) return null;

    const duplicate = nonGECategories.some(
      category => category.name.toLowerCase() === trimmedName.toLowerCase()
    );

    if (duplicate) {
      alert('This Non-GE category already exists.');
      return null;
    }

    const created = await addNonGECategory(trimmedName);
    if (created) {
      await fetchNonGECategories();
      closeModal('nonGECategory');
    }

    return created;
  };

  const handleEditNonGECategory = async (category, newName) => {
    const trimmedName = String(newName || '').trim();
    if (!category?.id || !trimmedName || category.name === 'Uncategorized') return null;

    const duplicate = nonGECategories.some(existingCategory =>
      existingCategory.id !== category.id &&
      existingCategory.name.toLowerCase() === trimmedName.toLowerCase()
    );

    if (duplicate) {
      alert('This Non-GE category already exists.');
      return null;
    }

    await updateNonGECategory(category.id, { name: trimmedName });
    await fetchNonGECategories();
    closeModal('nonGEEditCategory');
    return { success: true };
  };

  const handleDeleteNonGECategory = async (category) => {
    if (!category?.id || category.name === 'Uncategorized') return null;

    await deleteNonGECategory(category.id);
    await fetchNonGECategories();
    await refetchNonGEStocks();
    closeModal('nonGEDeleteCategory');
    return { success: true };
  };

  const handleCreateNonGECustomItem = async (item) => {
    const created = await addNonGECustomItem(item);
    if (created) {
      await fetchNonGECustomItems();
    }
    return created;
  };

  const handleBulkAddNonGEItems = async ({ items }) => {
    const existingKeys = new Set(nonGEAllStocks.map(getNonGEDuplicateKey).filter(Boolean));
    let added = 0;
    let skipped = 0;

    for (const item of items) {
      const duplicateKey = getNonGEDuplicateKey(item);
      if (!duplicateKey || existingKeys.has(duplicateKey)) {
        skipped += 1;
        continue;
      }

      const created = await addNonGEStock({
        ...item,
        shares: 0,
        totalCost: 0,
        sharesSold: 0,
        totalCostSold: 0,
        totalCostBasisSold: 0,
      });

      if (created) {
        existingKeys.add(duplicateKey);
        added += 1;
      } else {
        skipped += 1;
      }
    }

    if (added > 0) {
      await refetchNonGEStocks();
    }

    return { added, skipped };
  };

  const handleOpenNonGEArchive = async () => {
    setNonGEArchivedLoading(true);
    try {
      const archived = await fetchNonGEArchivedStocks();
      setNonGEArchivedStocks(archived);
    } finally {
      setNonGEArchivedLoading(false);
    }
  };

  const handleArchiveNonGEStock = async (stock) => {
    const success = await archiveNonGEStock(stock.id);
    if (success) {
      await refetchNonGEStocks();
    }
  };

  const handleRequestArchiveNonGEStock = (stock) => {
    setNonGEStockToArchive(stock);
    openModal('nonGEArchiveConfirm');
  };

  const handleConfirmArchiveNonGEStock = async () => {
    if (!nonGEStockToArchive) return;
    await handleArchiveNonGEStock(nonGEStockToArchive);
    setNonGEStockToArchive(null);
    closeModal('nonGEArchiveConfirm');
  };

  const handleRestoreNonGEStock = async (stock) => {
    const success = await restoreNonGEStock(stock.id);
    if (success) {
      await refetchNonGEStocks();
      await handleOpenNonGEArchive();
    }
  };

  const handleBuyWithWatchlistCleanup = async (data) => {
    await handleBuy(data);
  };

  const handleOpenMoveToNonGE = async (stock) => {
    setMoveToNonGEError('');
    setMoveToNonGESummary({ transactionCount: 0 });
    openModal('moveToNonGE', { stock });
    setMoveToNonGESummaryLoading(true);
    try {
      const summary = await fetchMoveSummary(stock.id);
      setMoveToNonGESummary(summary);
    } finally {
      setMoveToNonGESummaryLoading(false);
    }
  };

  const handleMoveToNonGE = async (destination) => {
    const result = await moveToNonGE(selectedStock, destination);
    if (result.success) {
      closeModal('moveToNonGE');
      if (result.stock?.id) {
        highlightRow(result.stock.id);
      }
    }
    return result;
  };

  // Drag and drop operations
  const handleCategoryDragStart = (e, category) => {

    e.dataTransfer.setData('categoryName', String(category));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleCategoryDragOver = (e) => {
    e.preventDefault();
  };

  const handleCategoryDrop = async (e, targetCategory) => {
    e.preventDefault();
    const draggedCategory = e.dataTransfer.getData('categoryName');

    if (!draggedCategory || draggedCategory === String(targetCategory)) return;

    try {
      // Get the target position
      const isInvestmentMode = tradeMode === 'investment';
      const filteredForMode = categories.filter(c =>
        Boolean(c.isInvestment) === isInvestmentMode
      );
      const targetIndex = filteredForMode.findIndex(c => c.name === targetCategory);

      if (targetIndex === -1) {
        console.error('Target category not found');
        return;
      }

      await reorderCategories(draggedCategory, targetIndex, tradeMode === 'investment');
      await fetchCategories();
    } catch (error) {
      console.error('Error reordering categories:', error);
      alert('Failed to reorder categories');
    }
  };

  const handleStockAction = (stock, action) => {
    if (action === 'calculate') {
      handleCalculateTime(stock);
      return;
    }
    openModal(action, { stock });
  };

  const handleStockDragStart = (e, stockId, sourceCategory) => {
    e.dataTransfer.setData('stockId', stockId.toString());
    e.dataTransfer.setData('sourceCategory', sourceCategory);
  };

  const handleStockDragOver = (e) => {
    e.preventDefault();
  };

  const handleStockDrop = async (e, targetStockId, targetCategory) => {
    e.preventDefault();
    const draggedStockId = parseInt(e.dataTransfer.getData('stockId'));
    const sourceCategory = e.dataTransfer.getData('sourceCategory');
    const isInvestmentMode = tradeMode === 'investment';

    // If targetStockId is null/undefined, we're dropping on category header
    if (!targetStockId || draggedStockId === targetStockId) {
      // Dropping on category header - move to end of category
      if (!targetStockId && sourceCategory !== targetCategory) {
        try {
          const draggedStock = stocks.find(s => s.id === draggedStockId);
          if (draggedStock) {
            const targetCategoryStocks = stocks.filter(s =>
              s.category === targetCategory && Boolean(s.isInvestment) === isInvestmentMode
            );
            const newPosition = targetCategoryStocks.length;

            await updateStock(draggedStockId, {
              category: targetCategory,
              position: newPosition
            });

            await refetch();
            highlightRow(draggedStockId);
          }
        } catch (error) {
          console.error('Error moving stock to category:', error);
          alert('Failed to move item');
        }
      }
      return;
    }

    try {
      if (sourceCategory !== targetCategory) {
        // Move to different category - need to set proper position
        const draggedStock = stocks.find(s => s.id === draggedStockId);
        const targetCategoryStocks = stocks.filter(s =>
          s.category === targetCategory && Boolean(s.isInvestment) === isInvestmentMode
        );
        const targetStockIndex = targetCategoryStocks.findIndex(s => s.id === targetStockId);

        if (draggedStock) {
          // Calculate new position: insert at target position
          const newPosition = targetStockIndex !== -1 ? targetStockIndex : targetCategoryStocks.length;

          // Update the stock's category and position
          await updateStock(draggedStockId, {
            category: targetCategory,
            position: newPosition
          });

          // Now reorder all stocks in the target category to fix positions
          const updatedTargetStocks = [
            ...targetCategoryStocks.slice(0, newPosition),
            draggedStock,
            ...targetCategoryStocks.slice(newPosition)
          ];

          // Update all positions in target category
          const updates = updatedTargetStocks.map((stock, index) => ({
            id: stock.id === draggedStockId ? draggedStockId : stock.id,
            user_id: userId,
            position: index,
            name: stock.id === draggedStockId ? draggedStock.name : stock.name,
            total_cost: stock.id === draggedStockId ? draggedStock.totalCost : stock.totalCost,
            shares: stock.id === draggedStockId ? draggedStock.shares : stock.shares,
            shares_sold: stock.id === draggedStockId ? draggedStock.sharesSold : stock.sharesSold,
            total_cost_sold: stock.id === draggedStockId ? draggedStock.totalCostSold : stock.totalCostSold,
            total_cost_basis_sold: stock.id === draggedStockId ? draggedStock.totalCostBasisSold : stock.totalCostBasisSold,
            limit4h: stock.id === draggedStockId ? draggedStock.limit4h : stock.limit4h,
            needed: stock.id === draggedStockId ? draggedStock.needed : stock.needed,
            timer_end_time: stock.id === draggedStockId ? draggedStock.timerEndTime : stock.timerEndTime,
            category: targetCategory,
            is_investment: isInvestmentMode
          }));

          await supabase
            .from('stocks')
            .upsert(updates, { onConflict: 'id' });

          await refetch();
          highlightRow(draggedStockId);
        }
      } else {
        // Reorder within same category
        await reorderStocks(draggedStockId, targetStockId, targetCategory, isInvestmentMode);
        await refetch();
        highlightRow(draggedStockId);
      }
    } catch (error) {
      console.error('Error handling stock drop:', error);
      alert('Failed to move item');
    }
  };

  const handleCalculateTime = (stock) => {
    openModal('timeCalculator', { stock });
  };

  const handleReorderNonGECategory = async (categoryId, newPosition) => {
    await reorderNonGECategories(categoryId, newPosition);
    await fetchNonGECategories();
  };

  const handleReorderNonGEStock = async (stockId, targetStockId, categoryId) => {
    await reorderNonGEStocks(stockId, targetStockId, categoryId);
    await refetchNonGEStocks();
  };

  const handleMoveNonGEStock = async (stockId, categoryId) => {
    await updateNonGEStock(stockId, { categoryId });
    await refetchNonGEStocks();
  };



  const filteredStocks = stocks.filter(s =>
    tradeMode === 'investment' ? s.isInvestment : !s.isInvestment
  );
  const filteredAllStocks = allStocks.filter(s =>
    tradeMode === 'investment' ? s.isInvestment : !s.isInvestment
  );
  const filteredCategories = categories.filter(c =>
    tradeMode === 'investment' ? c.isInvestment : !c.isInvestment
  );

  const categoryNames = filteredCategories.map(c => c.name);

  const groupedStocks = filteredCategories.reduce((acc, cat) => {
    acc[cat.name] = filteredStocks.filter(s => s.category === cat.name);
    return acc;
  }, {});
  const groupedStatsStocks = filteredCategories.reduce((acc, cat) => {
    acc[cat.name] = filteredAllStocks.filter(s => s.category === cat.name);
    return acc;
  }, {});

  // Add uncategorized investment/trade stocks that have no matching category
  const uncategorizedFiltered = filteredStocks.filter(s =>
    s.category === 'Uncategorized' || !s.category || !categoryNames.includes(s.category)
  );
  if (uncategorizedFiltered.length > 0 && !filteredCategories.some(c => c.name === 'Uncategorized')) {
    groupedStocks['Uncategorized'] = uncategorizedFiltered;
  }
  const uncategorizedStats = filteredAllStocks.filter(s =>
    s.category === 'Uncategorized' || !s.category || !categoryNames.includes(s.category)
  );
  if (uncategorizedStats.length > 0 && !filteredCategories.some(c => c.name === 'Uncategorized')) {
    groupedStatsStocks['Uncategorized'] = uncategorizedStats;
  }



  return (
    <TradeProvider stocks={stocks} allStocks={allStocks} categories={categories} refetchStocks={refetch} refetchCategories={fetchCategories}>
    <NonGEProvider
      stocks={nonGEStocks}
      allStocks={nonGEAllStocks}
      categories={nonGECategories}
      customItems={nonGECustomItems}
      refetchStocks={refetchNonGEStocks}
      refetchCategories={fetchNonGECategories}
      refetchCustomItems={fetchNonGECustomItems}
    >
    <div style={{
      minHeight: '100vh',
      background: 'rgb(15, 23, 42)',
      color: 'white'
    }}>
      {/* Top bar - full width edge to edge */}
      <div className="topbar">
        <div style={{
          maxWidth: '1600px',
          margin: '0 auto',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          {/* Left - Navigation tabs */}
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              onClick={() => navigateToPage('home')}
              style={{
                padding: '0.75rem 1.5rem',
                background: currentPage === 'home' ? 'rgb(168, 85, 247)' : 'transparent',
                border: 'none',
                borderRadius: '0.5rem',
                color: 'white',
                cursor: 'pointer',
                fontWeight: '600',
                transition: 'background 0.2s',
                fontSize: '0.875rem'
              }}
              onMouseOver={(e) => {
                if (currentPage !== 'home') {
                  e.currentTarget.style.background = 'rgba(168, 85, 247, 0.3)';
                }
              }}
              onMouseOut={(e) => {
                if (currentPage !== 'home') {
                  e.currentTarget.style.background = 'transparent';
                }
              }}
            >
              🏠 Home
            </button>
            <button
              onClick={() => navigateToPage('trade')}
              style={{
                padding: '0.75rem 1.5rem',
                background: currentPage === 'trade' ? 'rgb(168, 85, 247)' : 'transparent',
                border: 'none',
                borderRadius: '0.5rem',
                color: 'white',
                cursor: 'pointer',
                fontWeight: '600',
                transition: 'background 0.2s',
                fontSize: '0.875rem'
              }}
              onMouseOver={(e) => {
                if (currentPage !== 'trade') {
                  e.currentTarget.style.background = 'rgba(168, 85, 247, 0.3)';
                }
              }}
              onMouseOut={(e) => {
                if (currentPage !== 'trade') {
                  e.currentTarget.style.background = 'transparent';
                }
              }}
            >
              💼 Trade
            </button>
            <button
              onClick={() => navigateToPage('nonge')}
              className={`topbar-nav-btn${currentPage === 'nonge' ? ' is-active' : ''}`}
            >
              <Package size={14} />
              Non-GE
            </button>
            <button
              onClick={() => navigateToPage('history')}
              style={{
                padding: '0.75rem 1.5rem',
                background: currentPage === 'history' ? 'rgb(168, 85, 247)' : 'transparent',
                border: 'none',
                borderRadius: '0.5rem',
                color: 'white',
                cursor: 'pointer',
                fontWeight: '600',
                transition: 'background 0.2s',
                fontSize: '0.875rem'
              }}
              onMouseOver={(e) => {
                if (currentPage !== 'history') e.currentTarget.style.background = 'rgba(168, 85, 247, 0.3)';
              }}
              onMouseOut={(e) => {
                if (currentPage !== 'history') e.currentTarget.style.background = 'transparent';
              }}
            >
              📜 History
            </button>
            <button
              onClick={() => navigateToPage('graphs')}
              style={{
                padding: '0.75rem 1.5rem',
                background: currentPage === 'graphs' ? 'rgb(168, 85, 247)' : 'transparent',
                border: 'none',
                borderRadius: '0.5rem',
                color: 'white',
                cursor: 'pointer',
                fontWeight: '600',
                transition: 'background 0.2s',
                fontSize: '0.875rem'
              }}
              onMouseOver={(e) => {
                if (currentPage !== 'graphs') e.currentTarget.style.background = 'rgba(168, 85, 247, 0.3)';
              }}
              onMouseOut={(e) => {
                if (currentPage !== 'graphs') e.currentTarget.style.background = 'transparent';
              }}
            >
              📊 Graphs
            </button>
            <button
              onClick={() => navigateToPage('analytics')}
              className={`topbar-nav-btn${currentPage === 'analytics' || currentPage === 'analyticsNonGE' ? ' is-active' : ''}`}
            >
              <BarChart3 size={14} />
              Analytics
            </button>
            <button
              onClick={() => navigateToPage('watchlist')}
              style={{
                padding: '0.75rem 1.5rem',
                background: currentPage === 'watchlist' ? 'rgb(168, 85, 247)' : 'transparent',
                border: 'none',
                borderRadius: '0.5rem',
                color: 'white',
                cursor: 'pointer',
                fontWeight: '600',
                transition: 'background 0.2s',
                fontSize: '0.875rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem'
              }}
              onMouseOver={(e) => {
                if (currentPage !== 'watchlist') e.currentTarget.style.background = 'rgba(168, 85, 247, 0.3)';
              }}
              onMouseOut={(e) => {
                if (currentPage !== 'watchlist') e.currentTarget.style.background = 'transparent';
              }}
            >
              <Eye size={14} />
              Watchlist
            </button>
          </div>

          {/* Center - Title */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <h1 style={{
              fontSize: '1.875rem',
              fontWeight: 'bold',
              background: 'linear-gradient(to right, rgb(96, 165, 250), rgb(192, 132, 252))',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
              margin: 0
            }}>
              OSRS Portfolio Tracker
            </h1>
            <a
              href="https://github.com/osrsprofittracker/OSRSProfitTracker/releases"
              target="_blank"
              rel="noreferrer"
              className="version-badge"
            >
              v{CURRENT_VERSION}
            </a>
          </div>

          {/* Right - Search + Notifications + User dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <GlobalSearch
            transactions={transactions}
            navigateToPage={navigateToPage}
            onExpandCategory={expandCategory}
          />
          <NotificationCenter
            notifications={notifications}
            unreadCount={unreadCount}
            onMarkAsRead={markAsRead}
            onMarkAllAsRead={markAllAsRead}
            onDismiss={dismissNotification}
            onClearAll={clearAllNotifications}
            onNavigate={handleNotificationNavigate}
            newsItems={newsItems}
            jmodComments={jmodComments}
            newJmodCount={notifications.filter(n => n.type === 'jmodReddit' && !n.read).length}
            newOsrsNewsCount={notifications.filter(n => n.type === 'osrsNews' && !n.read).length}
            priceAlerts={priceAlerts}
            allPriceAlerts={allPriceAlerts}
            onEditAlert={(alert) => openModal('priceAlert', { alertItem: { itemId: alert.itemId, itemName: alert.itemName } })}
            onDismissAlert={dismissPriceAlert}
            onNewAlert={() => navigateToPage('graphs')}
          />
          <div className="user-dropdown-wrapper" ref={userDropdownRef}>
            <button
              className="user-dropdown-trigger"
              onPointerDown={() => {
                if (!userMenuOpen) {
                  setUserMenuOpen(true);
                  ignoreNextUserMenuClickRef.current = true;
                }
              }}
              onClick={() => {
                if (ignoreNextUserMenuClickRef.current) {
                  ignoreNextUserMenuClickRef.current = false;
                  return;
                }
                setUserMenuOpen(prev => !prev);
              }}
            >
              <span className="user-dropdown-name">
                {session?.user?.user_metadata?.username || userEmail}
              </span>
              <span className="user-dropdown-caret">▾</span>
            </button>

            {userMenuOpen && (
              <div className="user-dropdown-menu">
                <button
                  className="user-dropdown-item"
                  onClick={() => { openModal('settings'); setUserMenuOpen(false); }}
                >
                  ⚙️ Settings
                </button>
                <a
                  href="https://buymeacoffee.com/osrsprofittracker"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="user-dropdown-item user-dropdown-item--support"
                  onClick={() => setUserMenuOpen(false)}
                >
                  ☕ Support Me
                </a>
                <button
                  className="user-dropdown-item user-dropdown-item--danger"
                  onClick={() => { handleLogout(); setUserMenuOpen(false); }}
                >
                  <LogOut size={14} /> Logout
                </button>
              </div>
            )}
          </div>
          </div>
        </div>
      </div>

      {/* Main content container */}
      <div style={{ maxWidth: '1600px', margin: '0 auto', padding: '0 2rem' }}>
        {currentPage === 'home' ? (
          <HomePage
            transactions={transactions}
            profitHistory={profitHistory}
            gpTradedStats={gpTradedStats}
            profits={profits}
            statsStocks={allStocks}
            nonGEStatsStocks={nonGEAllStocks}
            visibleProfits={visibleProfits}
            watchlistItems={watchlistItems}
            numberFormat={numberFormat}
            milestones={milestones}
            milestoneProgress={milestoneProgress}
            onNavigateToTrade={() => navigateToPage('trade')}
            onNavigateToWatchlist={() => navigateToPage('watchlist')}
            onAddDumpProfit={() => openModal('dumpProfit')}
            onAddReferralProfit={() => openModal('referralProfit')}
            onAddBondsProfit={() => openModal('bondsProfit')}
            onAddActiveFlippingProfit={() => openModal('activeFlippingProfit')}
            onOpenMilestoneModal={() => openModal('milestone', { milestoneView: 'main' })}
            onOpenMilestoneHistory={() => openModal('milestone', { milestoneView: 'history' })}
          />
        ) : currentPage === 'history' ? (
          <HistoryPage
            pagedTransactions={pagedTransactions}
            profitHistory={profitHistory}
            pagedLoading={pagedLoading}
            totalCount={totalCount}
            totalPages={totalPages}
            page={page}
            pageSize={pageSize}
            filters={filters}
            historySource={historySource}
            onChangeHistorySource={changeHistorySource}
            historyProfitTypes={historyProfitTypes}
            onChangeHistoryProfitTypes={changeHistoryProfitTypes}
            visibleProfits={visibleProfits}
            onGoToPage={goToPage}
            onChangePageSize={changePageSize}
            onApplyFilters={applyFilters}
            onInit={initPaged}
            numberFormat={numberFormat}
            sortConfig={historySortConfig}
            onApplySort={applySort}
            onReset={resetPaged}
            onUndo={undoTransaction}
            showMembershipIcon={visibleColumns.membershipIcon}
            nonGEStocks={nonGEAllStocks}
          />
        ) : currentPage === 'graphs' ? (
          <GraphsPage
            userId={userId}
            initialItemId={graphItemId}
            navigateToPage={navigateToPage}
            watchlistItems={watchlistItems}
            onQuickAddWatchlist={handleQuickAddWatchlistFromGraphs}
            priceAlerts={priceAlerts}
            onPriceAlert={handleOpenPriceAlert}
            stockNotes={stockNotes}
            onSaveNote={saveNote}
          />
        ) : currentPage === 'analytics' ? (
          <AnalyticsPage
            userId={userId}
            transactions={transactions}
            profitHistory={profitHistory}
            profits={profits}
            numberFormat={numberFormat}
            initialTab={initialTabParam}
            navigateToPage={navigateToPage}
            milestones={milestones}
            milestoneHistory={milestoneHistory}
            milestoneProgress={milestoneProgress}
            transactionHistoryScope={transactionHistoryScope}
            profitHistoryScope={profitHistoryScope}
            loadFullTransactions={loadFullTransactions}
            loadFullProfitHistory={loadFullProfitHistory}
            fullTransactionsLoading={fullTransactionsLoading}
            fullProfitHistoryLoading={fullProfitHistoryLoading}
          />
        ) : currentPage === 'analyticsNonGE' ? (
          <NonGEAnalyticsPage
            userId={userId}
            stocks={nonGEAllStocks}
            categories={nonGECategories}
            transactions={transactions}
            profitHistory={profitHistory}
            numberFormat={numberFormat}
            navigateToPage={navigateToPage}
            transactionHistoryScope={transactionHistoryScope}
            profitHistoryScope={profitHistoryScope}
            loadFullTransactions={loadFullTransactions}
            loadFullProfitHistory={loadFullProfitHistory}
            fullTransactionsLoading={fullTransactionsLoading}
            fullProfitHistoryLoading={fullProfitHistoryLoading}
          />
        ) : currentPage === 'nonge' ? (
          <NonGEPage
            stocks={nonGEStocks}
            categories={nonGECategories}
            loading={nonGEStocksLoading || nonGECategoriesLoading || nonGECustomItemsLoading}
            numberFormat={numberFormat}
            sortConfig={sortConfig}
            onSort={handleSort}
            onAddCategory={() => openModal('nonGECategory')}
            onAddItem={(categoryId) => openModal('nonGEAddItem', { category: categoryId || nonGECategories[0]?.id || '' })}
            onEditCategory={(category) => openModal('nonGEEditCategory', { category })}
            onDeleteCategory={(category) => openModal('nonGEDeleteCategory', { category })}
            onBulkAdd={() => openModal('nonGEBulkAdd')}
            onBulkBuy={() => openModal('nonGEBulkBuy')}
            onBulkSell={() => openModal('nonGEBulkSell')}
            onArchiveOpen={async () => {
              await handleOpenNonGEArchive();
              openModal('nonGEArchive');
            }}
            onArchive={handleArchiveNonGEStock}
            onArchiveRequest={handleRequestArchiveNonGEStock}
            onReorderCategory={handleReorderNonGECategory}
            onReorderStock={handleReorderNonGEStock}
            onMoveStock={handleMoveNonGEStock}
            onBuy={(stock) => openModal('nonGEBuy', { stock })}
            onSell={(stock) => openModal('nonGESell', { stock })}
            onRemove={(stock) => openModal('nonGERemove', { stock })}
            onAdjust={(stock) => openModal('nonGEAdjust', { stock })}
            onNotes={(stock) => openModal('nonGENotes', { stock })}
          />
        ) : currentPage === 'watchlist' ? (
          <WatchlistPage
            watchlistItems={watchlistItems}
            loading={watchlistLoading}
            isReordering={watchlistReordering}
            onAddWatchlistItem={handleAddWatchlistItem}
            onUpdateWatchlistItem={handleUpdateWatchlistItem}
            onDeleteWatchlistItem={handleDeleteWatchlistItem}
            onReorderWatchlistItems={reorderWatchlistItems}
            onViewGraph={(item) => navigateToPage('graphs', { query: { item: item.itemId } })}
            onConvertToStock={handleConvertWatchlistToStock}
            onOpenPriceAlert={handleOpenPriceAlert}
          />
        ) : (
          <>
            <CategoryQuickNav
              categories={categoryNames}
              collapsedCategories={collapsedCategories}
              onNavigate={handleQuickNavNavigate}
            />

            <TradeStatusStrip
              stocks={filteredAllStocks}
              gePrices={gePrices}
              numberFormat={numberFormat}
            >
              <MilestoneProgressBar
                milestones={milestones}
                currentProgress={milestoneProgress}
                selectedPeriod={selectedMilestonePeriod}
                onPeriodChange={setSelectedMilestonePeriod}
                onOpenModal={() => openModal('milestone', { milestoneView: 'main' })}
                numberFormat={numberFormat}
              />

              <div className="trade-quick-actions" aria-label="Trade quick actions">
                <div className="trade-quick-actions-header">
                  <span className="trade-quick-actions-title">Quick Actions</span>
                </div>
                <div className="trade-quick-actions-grid">
                  <div className="trade-quick-action-group">
                    <button
                      type="button"
                      onClick={() => openModal('category')}
                      className="trade-quick-action-btn is-category"
                    >
                      <FolderPlus size={14} />
                      Add Category
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await refreshArchivedStocks();
                        openModal('newStock', { newStockCategory: '' });
                      }}
                      className="trade-quick-action-btn is-item"
                    >
                      <PackagePlus size={14} />
                      Add Item
                    </button>
                  </div>
                  <div className="trade-quick-action-group">
                    <button
                      type="button"
                      onClick={() => openModal('bulkBuy')}
                      className="trade-quick-action-btn is-success"
                    >
                      <ShoppingCart size={14} />
                      Bulk Buy
                    </button>
                    <button
                      type="button"
                      onClick={() => openModal('bulkSell')}
                      className="trade-quick-action-btn is-danger"
                    >
                      <TrendingDown size={14} />
                      Bulk Sell
                    </button>
                  </div>
                  <div className="trade-quick-action-group trade-quick-action-group-archive">
                    <button
                      type="button"
                      onClick={async () => {
                        await handleOpenArchive();
                        openModal('archive');
                      }}
                      className="trade-quick-action-btn"
                    >
                      <Archive size={14} />
                      Archive
                    </button>
                  </div>
                </div>
              </div>

              <AltAccountTimer
                altAccountTimer={altAccountTimer}
                onSetAltTimer={() => openModal('altTimer')}
                onResetAltTimer={handleResetAltTimer}
                currentTime={currentTime}
              />
            </TradeStatusStrip>
            {/* Trade Mode Toggle */}
            <div className="trade-mode-toggle-wrapper">
              <div className="trade-mode-toggle">
                <button
                  className={`trade-mode-btn ${tradeMode === 'trade' ? 'active' : ''}`}
                  onClick={() => switchTradeMode('trade')}
                >
                  💼 Trading
                </button>
                <button
                  className={`trade-mode-btn ${tradeMode === 'investment' ? 'active' : ''}`}
                  onClick={() => switchTradeMode('investment')}
                >
                  📈 Investments
                </button>
              </div>
            </div>



            {Object.entries(groupedStocks).map(([category, categoryStocks]) => (
              <CategorySection
                key={category}
                category={category}
                stocks={categoryStocks}
                statsStocks={groupedStatsStocks[category] || []}
                isCollapsed={collapsedCategories[category]}
                onToggleCollapse={toggleCategory}
                onAddStock={(cat) => openModal('newStock', { newStockCategory: cat })}
                onDeleteCategory={(cat) => openModal('deleteCategory', { category: cat })}
                onEditCategory={(cat) => openModal('editCategory', { category: cat })}
                onBuy={(stock) => openModal('buy', { stock })}
                onSell={(stock) => openModal('sell', { stock })}
                onRemove={(stock) => openModal('remove', { stock })}
                onAdjust={(stock) => openModal('adjust', { stock })}
                onDelete={(stock) => openModal('delete', { stock })}
                onArchive={(stock) => {
                  handleArchive(stock);
                  openModal('archiveConfirm');
                }}
                onNotes={(stock) => openModal('notes', { stock })}
                onCalculate={handleCalculateTime}
                onDragStart={handleStockDragStart}
                onDragOver={handleStockDragOver}
                onCategoryDragStart={handleCategoryDragStart}
                onCategoryDragOver={handleCategoryDragOver}
                onCategoryDrop={handleCategoryDrop}
                onDrop={handleStockDrop}
                highlightedRows={highlightedRows}
                sortConfig={sortConfig}
                onSort={handleSort}
                visibleColumns={visibleColumns}
                stockNotes={stockNotes}
                currentTime={currentTime}
                numberFormat={numberFormat}
                showCategoryStats={showCategoryStats}
                showCategoryUnrealisedProfit={showCategoryUnrealisedProfit}
                showMembershipIcon={visibleColumns.membershipIcon}
                showInvestmentDate={tradeMode === 'investment' && visibleColumns.investmentStartDate}
                onInvestmentDateChange={handleInvestmentDateChange}
                onPriceAlert={handleOpenPriceAlert}
                priceAlerts={priceAlerts}
                onViewGraph={(stock) => stock.itemId && navigateToPage('graphs', { query: { item: stock.itemId } })}
                onMoveToNonGE={handleOpenMoveToNonGE}
              />
            ))}

          </>
        )}

        <ModalManager
          isSubmitting={isSubmitting}
          bulkSummaryData={bulkSummaryData}
          isUndoing={isUndoing}
          undoResult={undoResult}
          handleBuy={handleBuyWithWatchlistCleanup}
          handleSell={handleSell}
          handleBulkBuy={handleBulkBuy}
          handleBulkSell={handleBulkSell}
          handleBulkUndo={handleBulkUndo}
          handleBulkSummaryDone={handleBulkSummaryDone}
          handleRemoveStock={handleRemoveStock}
          handleAdjust={handleAdjust}
          handleDelete={handleDelete}
          handleAddStock={handleAddStock}
          handleAddCategory={handleAddCategory}
          handleDeleteCategory={handleDeleteCategory}
          handleEditCategory={handleEditCategory}
          handleAddDumpProfit={handleAddDumpProfit}
          handleAddReferralProfit={handleAddReferralProfit}
          handleAddBondsProfit={handleAddBondsProfit}
          handleAddActiveFlippingProfit={handleAddActiveFlippingProfit}
          handleUpdateMilestone={handleUpdateMilestone}
          archivedStocks={archivedStocks}
          archivedLoading={archivedLoading}
          stockToArchive={stockToArchive}
          handleConfirmArchive={handleConfirmArchive}
          handleRestore={handleRestore}
          handleMoveToNonGE={handleMoveToNonGE}
          handleAddNonGEItem={handleAddNonGEItem}
          handleAddNonGECategory={handleAddNonGECategory}
          handleEditNonGECategory={handleEditNonGECategory}
          handleDeleteNonGECategory={handleDeleteNonGECategory}
          handleCreateNonGECustomItem={handleCreateNonGECustomItem}
          handleBulkAddNonGEItems={handleBulkAddNonGEItems}
          handleRestoreNonGEStock={handleRestoreNonGEStock}
          nonGEStockToArchive={nonGEStockToArchive}
          handleConfirmArchiveNonGEStock={handleConfirmArchiveNonGEStock}
          nonGETradeSubmitting={nonGETradeSubmitting}
          nonGEBulkSummaryData={nonGEBulkSummaryData}
          nonGEBulkUndoing={nonGEBulkUndoing}
          nonGEBulkUndoResult={nonGEBulkUndoResult}
          handleNonGEBuy={handleNonGEBuy}
          handleNonGESell={handleNonGESell}
          handleNonGEBulkBuy={handleNonGEBulkBuy}
          handleNonGEBulkSell={handleNonGEBulkSell}
          handleNonGEBulkUndo={handleNonGEBulkUndo}
          handleNonGEBulkSummaryDone={handleNonGEBulkSummaryDone}
          handleNonGERemove={handleNonGERemove}
          handleNonGEAdjust={handleNonGEAdjust}
          handleNonGESaveNotes={handleNonGESaveNotes}
          handleSetAltTimer={handleSetAltTimer}
          handleSaveNotes={handleSaveNotes}
          handleCloseChangelog={handleCloseChangelog}
          handleSavePriceAlert={handleSavePriceAlert}
          handleDeletePriceAlert={handleDeletePriceAlert}
          tradeMode={tradeMode}
          stockNotes={stockNotes}
          dumpProfit={dumpProfit}
          referralProfit={referralProfit}
          bondsProfit={bondsProfit}
          activeFlippingProfit={activeFlippingProfit}
          numberFormat={numberFormat}
          groupedStocks={groupedStocks}
          groupedStatsStocks={groupedStatsStocks}
          categoryNames={categoryNames}
          geIconMap={geIconMap}
          gePrices={gePrices}
          priceAlerts={priceAlerts}
          nonGECategories={nonGECategories}
          nonGECustomItems={nonGECustomItems}
          nonGEStocks={nonGEStocks}
          nonGEAllStocks={nonGEAllStocks}
          nonGEArchivedStocks={nonGEArchivedStocks}
          nonGEArchivedLoading={nonGEArchivedLoading}
          moveToNonGESummary={moveToNonGESummary}
          moveToNonGESummaryLoading={moveToNonGESummaryLoading}
          moveToNonGEError={moveToNonGEError}
          moveToNonGESubmitting={moveToNonGESubmitting}
          visibleColumns={visibleColumns}
          visibleProfits={visibleProfits}
          showCategoryStats={showCategoryStats}
          showUnrealisedProfitStats={showUnrealisedProfitStats}
          showCategoryUnrealisedProfit={showCategoryUnrealisedProfit}
          notificationPreferences={notificationPreferences}
          updateNotificationPreference={updateNotificationPreference}
          notificationVolume={notificationVolume}
          updateSettings={updateSettings}
          milestones={milestones}
          milestoneProgress={milestoneProgress}
          milestoneHistory={milestoneHistory}
          PRESET_GOALS={PRESET_GOALS}
        />

      </div>
      <Footer />
    </div>
    </NonGEProvider>
    </TradeProvider>
  );
}
