import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { mapRow } from '../utils/mapRow';

const WATCHLIST_KEY_MAP = {
  id: 'id',
  itemId: 'item_id',
  itemName: 'item_name',
  targetBuyPrice: ['target_buy_price', null],
  targetSellPrice: ['target_sell_price', null],
  notes: ['notes', ''],
  position: ['position', null],
  createdAt: ['created_at', null],
  updatedAt: ['updated_at', null],
};

const formatWatchlistItem = (row) => mapRow(row, WATCHLIST_KEY_MAP);

export function useWatchlist(userId) {
  const [watchlistItems, setWatchlistItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isReordering, setIsReordering] = useState(false);
  const reorderInFlight = useRef(false);

  const fetchWatchlist = useCallback(async () => {
    if (!userId) return;

    const { data, error } = await supabase
      .from('watchlist_items')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: true });

    if (error) {
      console.error('Error fetching watchlist items:', error);
      setWatchlistItems([]);
    } else {
      setWatchlistItems((data || []).map(formatWatchlistItem)
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0)));
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    fetchWatchlist();
  }, [userId, fetchWatchlist]);

  const addWatchlistItem = useCallback(async (item) => {
    if (!item?.targetBuyPrice && !item?.targetSellPrice) {
      console.error('Error adding watchlist item: missing both target prices', item);
      return false;
    }

    const { error } = await supabase
      .from('watchlist_items')
      .insert({
        user_id: userId,
        item_id: item.itemId,
        item_name: item.itemName,
        target_buy_price: item.targetBuyPrice ?? null,
        target_sell_price: item.targetSellPrice ?? null,
        notes: item.notes?.trim() || null,
        ...(watchlistItems.some(entry => entry.position != null) ? {
          position: Math.max(...watchlistItems.map(entry => entry.position ?? -1)) + 1,
        } : {}),
      });

    if (error) {
      console.error('Error adding watchlist item:', {
        message: error.message,
        details: error.details,
        hint: error.hint,
        code: error.code,
      });
      return false;
    }
    return true;
  }, [userId, watchlistItems]);

  const reorderWatchlistItems = useCallback(async (itemId, targetItemId) => {
    if (!userId || reorderInFlight.current) return false;

    const fromIndex = watchlistItems.findIndex(item => item.id === itemId);
    const toIndex = watchlistItems.findIndex(item => item.id === targetItemId);
    if (fromIndex === -1 || toIndex === -1) return false;
    if (fromIndex === toIndex) return true;

    const previousItems = watchlistItems;
    const reordered = [...watchlistItems];
    const [movingItem] = reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, movingItem);

    reorderInFlight.current = true;
    setIsReordering(true);
    setWatchlistItems(reordered.map((item, position) => ({ ...item, position })));

    try {
      const { error } = await supabase.rpc('reorder_watchlist_items', {
        item_ids: reordered.map(item => item.id),
      });
      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error reordering watchlist items:', error);
      setWatchlistItems(previousItems);
      await fetchWatchlist();
      return false;
    } finally {
      reorderInFlight.current = false;
      setIsReordering(false);
    }
  }, [userId, watchlistItems, fetchWatchlist]);

  const updateWatchlistItem = useCallback(async (id, updates) => {
    const dbUpdates = {};
    if (updates.targetBuyPrice !== undefined) dbUpdates.target_buy_price = updates.targetBuyPrice;
    if (updates.targetSellPrice !== undefined) dbUpdates.target_sell_price = updates.targetSellPrice;
    if (updates.notes !== undefined) dbUpdates.notes = updates.notes?.trim() || null;

    const { error } = await supabase
      .from('watchlist_items')
      .update(dbUpdates)
      .eq('id', id)
      .eq('user_id', userId);

    if (error) {
      console.error('Error updating watchlist item:', error);
      return false;
    }
    return true;
  }, [userId]);

  const deleteWatchlistItem = useCallback(async (id) => {
    const { error } = await supabase
      .from('watchlist_items')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);

    if (error) {
      console.error('Error deleting watchlist item:', error);
      return false;
    }
    return true;
  }, [userId]);

  return {
    watchlistItems,
    loading,
    isReordering,
    addWatchlistItem,
    updateWatchlistItem,
    deleteWatchlistItem,
    reorderWatchlistItems,
    refetch: fetchWatchlist,
  };
}
