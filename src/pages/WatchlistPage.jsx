import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Bell, Eye, GripVertical, Plus, RefreshCw, ShoppingCart, Trash2 } from 'lucide-react';
import { useGEData } from '../contexts/GEDataContext';
import { formatNumber } from '../utils/formatters';
import { searchGEItems } from '../utils/geItemSearch';
import ItemIcon from '../components/ItemIcon';
import '../styles/watchlist-page.css';

function parseTargetValue(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return null;
  const numeric = Number(trimmed);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  return Math.floor(numeric);
}

function formatWatchlistPercent(value) {
  if (!Number.isFinite(value)) return '';
  return `${Math.abs(value).toFixed(2)}%`;
}

function watchlistStatus({ buyHit, sellHit, buyDeltaPct, sellDeltaPct }) {
  if (buyHit) return `Buy ${formatWatchlistPercent(buyDeltaPct)} below target`;
  if (sellHit) return `Sell ${formatWatchlistPercent(sellDeltaPct)} above target`;

  const buyDistance = buyDeltaPct == null ? Infinity : Math.max(buyDeltaPct, 0);
  const sellDistance = sellDeltaPct == null ? Infinity : Math.max(-sellDeltaPct, 0);

  if (buyDistance === Infinity && sellDistance === Infinity) return 'Watching';
  if (buyDistance <= sellDistance) return `Buy ${formatWatchlistPercent(buyDistance)} away`;
  return `Sell ${formatWatchlistPercent(sellDistance)} away`;
}

export default function WatchlistPage({
  watchlistItems = [],
  loading = false,
  isReordering = false,
  onAddWatchlistItem,
  onUpdateWatchlistItem,
  onDeleteWatchlistItem,
  onReorderWatchlistItems,
  onViewGraph,
  onConvertToStock,
  onOpenPriceAlert,
}) {
  const { geMapping, gePrices, geIconMap, mappingLoading } = useGEData();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItemId, setSelectedItemId] = useState(null);
  const [selectedItemName, setSelectedItemName] = useState('');
  const [targetBuyPrice, setTargetBuyPrice] = useState('');
  const [targetSellPrice, setTargetSellPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchRef = useRef(null);
  const dropdownRef = useRef(null);
  const [draggedItemId, setDraggedItemId] = useState(null);
  const [dropTargetId, setDropTargetId] = useState(null);
  const [reorderError, setReorderError] = useState('');
  const reorderDisabled = isReordering || isSubmitting || !onReorderWatchlistItems;

  const clearDrag = () => {
    setDraggedItemId(null);
    setDropTargetId(null);
  };

  const handleReorder = async (itemId, targetItemId) => {
    clearDrag();
    if (reorderDisabled || itemId === targetItemId) return;
    setReorderError('');
    try {
      const success = await onReorderWatchlistItems(itemId, targetItemId);
      if (!success) setReorderError('Could not save watchlist order. Please try again.');
    } catch {
      setReorderError('Could not save watchlist order. Please try again.');
    }
  };

  const filteredItems = useMemo(() => {
    return searchGEItems(geMapping, searchQuery, 40);
  }, [searchQuery, geMapping]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (!showDropdown) return;
      if (dropdownRef.current?.contains(event.target)) return;
      if (searchRef.current?.contains(event.target)) return;
      setShowDropdown(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showDropdown]);

  const resetForm = () => {
    setEditingItemId(null);
    setSearchQuery('');
    setSelectedItemId(null);
    setSelectedItemName('');
    setTargetBuyPrice('');
    setTargetSellPrice('');
    setNotes('');
    setError('');
    setShowDropdown(false);
  };

  const handleStartCreate = () => {
    resetForm();
    setIsFormOpen(true);
  };

  const handleStartEdit = (item) => {
    setEditingItemId(item.id);
    setSearchQuery(item.itemName);
    setSelectedItemId(item.itemId);
    setSelectedItemName(item.itemName);
    setTargetBuyPrice(item.targetBuyPrice ? String(item.targetBuyPrice) : '');
    setTargetSellPrice(item.targetSellPrice ? String(item.targetSellPrice) : '');
    setNotes(item.notes || '');
    setError('');
    setShowDropdown(false);
    setIsFormOpen(true);
  };

  const handleCancel = () => {
    setIsFormOpen(false);
    resetForm();
  };

  const handleSelectItem = (item) => {
    setSelectedItemId(item.id);
    setSelectedItemName(item.name);
    setSearchQuery(item.name);
    setShowDropdown(false);
    setError('');
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;

    const parsedBuy = parseTargetValue(targetBuyPrice);
    const parsedSell = parseTargetValue(targetSellPrice);

    if (!parsedBuy && !parsedSell) {
      setError('Set at least one target price.');
      return;
    }

    if (!editingItemId && !selectedItemId) {
      setError('Select an item from the dropdown.');
      return;
    }

    const duplicateItem = watchlistItems.some(
      item => item.itemId === selectedItemId && item.id !== editingItemId
    );
    if (!editingItemId && duplicateItem) {
      setError('This item is already in your watchlist.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      let success = false;
      if (editingItemId) {
        success = await onUpdateWatchlistItem(editingItemId, {
          targetBuyPrice: parsedBuy,
          targetSellPrice: parsedSell,
          notes,
        });
      } else {
        success = await onAddWatchlistItem({
          itemId: selectedItemId,
          itemName: selectedItemName,
          targetBuyPrice: parsedBuy,
          targetSellPrice: parsedSell,
          notes,
        });
      }

      if (!success) {
        setError('Could not save watchlist item. Please try again.');
        return;
      }

      handleCancel();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="watchlist-page">
      <div className="watchlist-header">
        <div className="watchlist-header-copy">
          <h1 className="watchlist-title">
            <Eye size={22} />
            <span>Watchlist</span>
          </h1>
          <p className="watchlist-subtitle">
            Track non-owned items, set target prices, and convert opportunities into active trades.
          </p>
        </div>
        <button className="btn btn-primary watchlist-add-btn" onClick={handleStartCreate} disabled={isReordering}>
          <Plus size={16} />
          Add Watchlist Item
        </button>
      </div>

      {isFormOpen && (
        <div className="watchlist-form-card">
          <h2 className="watchlist-form-title">
            {editingItemId ? 'Edit Watchlist Item' : 'New Watchlist Item'}
          </h2>

          <div className="watchlist-form-grid">
            <div className="watchlist-form-group watchlist-form-group-full">
              <label className="watchlist-form-label">Item</label>
              <input
                ref={searchRef}
                type="text"
                className="watchlist-form-input"
                placeholder={mappingLoading ? 'Loading items...' : 'Search for item...'}
                value={searchQuery}
                onChange={(event) => {
                  if (editingItemId) return;
                  setSearchQuery(event.target.value);
                  setSelectedItemId(null);
                  setSelectedItemName('');
                  setShowDropdown(true);
                  setError('');
                }}
                onFocus={() => {
                  if (!editingItemId && searchQuery.trim()) setShowDropdown(true);
                }}
                disabled={mappingLoading || !!editingItemId}
              />
              {showDropdown && filteredItems.length > 0 && !editingItemId && (
                <div className="watchlist-search-dropdown" ref={dropdownRef}>
                  {filteredItems.map(item => (
                    <button
                      key={item.id}
                      className="watchlist-search-option"
                      onMouseDown={() => handleSelectItem(item)}
                    >
                      <span className="watchlist-search-option-name">
                        <ItemIcon
                          src={geIconMap[item.id]}
                          alt=""
                          className="watchlist-search-option-icon"
                          fallbackText={item.name}
                        />
                        <span>{item.name}</span>
                      </span>
                      <span className="watchlist-search-option-limit">
                        Limit: {item.limit?.toLocaleString() ?? '-'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="watchlist-form-group">
              <label className="watchlist-form-label">Target Buy (Low)</label>
              <input
                type="number"
                min="1"
                className="watchlist-form-input"
                placeholder="e.g. 2350000"
                value={targetBuyPrice}
                onChange={(event) => setTargetBuyPrice(event.target.value)}
              />
            </div>

            <div className="watchlist-form-group">
              <label className="watchlist-form-label">Target Sell (High)</label>
              <input
                type="number"
                min="1"
                className="watchlist-form-input"
                placeholder="e.g. 2560000"
                value={targetSellPrice}
                onChange={(event) => setTargetSellPrice(event.target.value)}
              />
            </div>

            <div className="watchlist-form-group watchlist-form-group-full">
              <label className="watchlist-form-label">Notes</label>
              <textarea
                className="watchlist-form-textarea"
                placeholder="Optional note"
                rows={3}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </div>
          </div>

          {error && <div className="watchlist-form-error">{error}</div>}

          <div className="watchlist-form-actions">
            <button className="btn btn-secondary" onClick={handleCancel}>
              Cancel
            </button>
            <button className="btn btn-success" onClick={handleSubmit} disabled={isSubmitting || isReordering}>
              {isSubmitting ? 'Saving...' : editingItemId ? 'Update' : 'Add Item'}
            </button>
          </div>
        </div>
      )}

      {watchlistItems.length > 1 && (
        <div className="watchlist-order-toolbar">
          <p id="watchlist-reorder-help">Drag a handle or use the arrows to reorder items.</p>
          <span role="status">{isReordering ? 'Saving order...' : ''}</span>
        </div>
      )}
      {reorderError && <div className="watchlist-order-error" role="alert">{reorderError}</div>}

      <div className="table-container watchlist-table-wrap" aria-busy={isReordering}>
        {loading ? (
          <div className="watchlist-empty">Loading watchlist...</div>
        ) : watchlistItems.length === 0 ? (
          <div className="watchlist-empty">
            No watchlist items yet. Add one to start tracking buy/sell targets.
          </div>
        ) : (
          <table className="table-base watchlist-table">
            <thead className="thead-base">
              <tr>
                <th className="th-base watchlist-order-heading" scope="col">Order</th>
                <th className="th-base">Item</th>
                <th className="th-base td-right">GE High</th>
                <th className="th-base td-right">GE Low</th>
                <th className="th-base td-right">Target Buy</th>
                <th className="th-base td-right">Target Sell</th>
                <th className="th-base">Status</th>
                <th className="th-base">Notes</th>
                <th className="th-base">Actions</th>
              </tr>
            </thead>
            <tbody>
              {watchlistItems.map((item, index) => {
                const live = gePrices[item.itemId];
                const high = live?.high ?? null;
                const low = live?.low ?? null;
                const buyHit = item.targetBuyPrice && low != null && low <= item.targetBuyPrice;
                const sellHit = item.targetSellPrice && high != null && high >= item.targetSellPrice;
                const buyDeltaPct = item.targetBuyPrice && low != null
                  ? ((low - item.targetBuyPrice) / item.targetBuyPrice) * 100
                  : null;
                const sellDeltaPct = item.targetSellPrice && high != null
                  ? ((high - item.targetSellPrice) / item.targetSellPrice) * 100
                  : null;
                const statusLabel = watchlistStatus({ buyHit, sellHit, buyDeltaPct, sellDeltaPct });

                return (
                  <tr
                    key={item.id}
                    className={`${index % 2 === 0 ? 'tr-even' : 'tr-odd'} ${draggedItemId === item.id ? 'watchlist-row-dragging' : ''} ${dropTargetId === item.id && draggedItemId !== item.id ? 'watchlist-row-drop-target' : ''}`}
                    onDragOver={(event) => {
                      if (!draggedItemId || reorderDisabled) return;
                      event.preventDefault();
                      event.dataTransfer.dropEffect = 'move';
                      setDropTargetId(item.id);
                    }}
                    onDragLeave={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget)) setDropTargetId(null);
                    }}
                    onDrop={(event) => {
                      if (!draggedItemId || reorderDisabled) return;
                      event.preventDefault();
                      handleReorder(draggedItemId, item.id);
                    }}
                  >
                    <td className="td-base watchlist-order-cell">
                      <div className="watchlist-order-controls">
                        <button
                          type="button"
                          className="watchlist-drag-handle"
                          draggable={!reorderDisabled && watchlistItems.length > 1}
                          disabled={reorderDisabled || watchlistItems.length < 2}
                          aria-label={`Reorder ${item.itemName}`}
                          aria-describedby={watchlistItems.length > 1 ? 'watchlist-reorder-help' : undefined}
                          title="Drag to reorder, or use the Up and Down arrow keys"
                          onDragStart={(event) => {
                            event.dataTransfer.effectAllowed = 'move';
                            event.dataTransfer.setData('text/plain', item.id);
                            setDraggedItemId(item.id);
                            setReorderError('');
                          }}
                          onDragEnd={clearDrag}
                          onKeyDown={(event) => {
                            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
                            event.preventDefault();
                            const target = watchlistItems[index + (event.key === 'ArrowUp' ? -1 : 1)];
                            if (target) handleReorder(item.id, target.id);
                          }}
                        >
                          <GripVertical size={18} aria-hidden="true" />
                        </button>
                        <div className="watchlist-move-buttons">
                          <button
                            type="button"
                            className="watchlist-move-btn"
                            disabled={reorderDisabled || index === 0}
                            aria-label={`Move ${item.itemName} up`}
                            title="Move up"
                            onClick={() => handleReorder(item.id, watchlistItems[index - 1].id)}
                          >
                            <ArrowUp size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="watchlist-move-btn"
                            disabled={reorderDisabled || index === watchlistItems.length - 1}
                            aria-label={`Move ${item.itemName} down`}
                            title="Move down"
                            onClick={() => handleReorder(item.id, watchlistItems[index + 1].id)}
                          >
                            <ArrowDown size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </td>
                    <td className="td-base watchlist-item-cell">
                      <a
                        className="watchlist-item-link"
                        href={`/graphs?item=${item.itemId}`}
                        title={`View price graph for ${item.itemName}`}
                        onClick={(event) => {
                          if (!onViewGraph || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
                          event.preventDefault();
                          onViewGraph(item);
                        }}
                      >
                        <ItemIcon
                          src={geIconMap[item.itemId]}
                          alt=""
                          className="watchlist-item-icon"
                          fallbackText={item.itemName}
                        />
                        <span>{item.itemName}</span>
                      </a>
                    </td>
                    <td className="td-base td-right">
                      {high != null ? formatNumber(high, 'full') : '-'}
                    </td>
                    <td className="td-base td-right">
                      {low != null ? formatNumber(low, 'full') : '-'}
                    </td>
                    <td className="td-base td-right">
                      {item.targetBuyPrice ? formatNumber(item.targetBuyPrice, 'full') : '-'}
                    </td>
                    <td className="td-base td-right">
                      {item.targetSellPrice ? formatNumber(item.targetSellPrice, 'full') : '-'}
                    </td>
                    <td className="td-base">
                      <span
                        className={`watchlist-status-badge ${
                          buyHit || sellHit
                            ? 'watchlist-status-badge-hit'
                            : 'watchlist-status-badge-watching'
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </td>
                    <td className="td-base watchlist-notes-cell" title={item.notes || ''}>
                      {item.notes || '-'}
                    </td>
                    <td className="td-base">
                      <div className="watchlist-actions">
                        <button
                          className="btn btn-blue btn-sm watchlist-action-btn"
                          onClick={() =>
                            onOpenPriceAlert?.({
                              itemId: item.itemId,
                              itemName: item.itemName,
                              defaultHighThreshold: item.targetSellPrice ?? null,
                              defaultLowThreshold: item.targetBuyPrice ?? null,
                            })
                          }
                          title="Open price alert modal"
                        >
                          <Bell size={12} />
                          <span>Alert</span>
                        </button>
                        <button
                          className="btn btn-secondary btn-sm watchlist-action-btn"
                          disabled={isReordering}
                          onClick={() => handleStartEdit(item)}
                        >
                          <RefreshCw size={12} />
                          <span>Edit</span>
                        </button>
                        <button
                          className="btn btn-success btn-sm watchlist-action-btn"
                          disabled={isReordering}
                          onClick={() => onConvertToStock?.(item)}
                        >
                          <ShoppingCart size={12} />
                          <span>Buy</span>
                        </button>
                        <button
                          className="btn btn-danger btn-sm watchlist-action-btn"
                          disabled={isReordering}
                          onClick={() => onDeleteWatchlistItem?.(item.id)}
                        >
                          <Trash2 size={12} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
