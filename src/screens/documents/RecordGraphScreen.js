import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Modal,
  PanResponder,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  EmptyState,
  LoadingIndicator,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { fetchDocumentsAndFolders } from '../../services/documentsService';
import {
  EDGE_COLORS,
  EDGE_LABELS,
  fetchRelationshipGraph,
  GROUP_COLORS,
  linkDocuments,
  unlinkDocuments,
} from '../../services/recordGraphService';
import { theme } from '../../theme';

const CANVAS_WIDTH = 640;
const CANVAS_HEIGHT = 420;
const NODE_WIDTH = 164;
const NODE_HEIGHT = 56;
const MIN_SCALE = 0.55;
const MAX_SCALE = 1.8;

const GROUP_ICONS = {
  identity: 'card-outline',
  vehicle: 'car-outline',
  insurance: 'shield-checkmark-outline',
  warranty: 'construct-outline',
  financial: 'receipt-outline',
  other: 'document-text-outline',
};

function getTouchDistance(touches) {
  if (!touches || touches.length < 2) return 0;
  const dx = touches[0].pageX - touches[1].pageX;
  const dy = touches[0].pageY - touches[1].pageY;
  return Math.hypot(dx, dy);
}

function computeNodePositions(nodes) {
  const cx = CANVAS_WIDTH / 2;
  const cy = CANVAS_HEIGHT / 2;
  const count = nodes.length;
  const positions = new Map();

  if (count === 0) return positions;
  if (count === 1) {
    positions.set(nodes[0].id, { x: cx, y: cy });
    return positions;
  }

  const rx = Math.min(230, 120 + count * 14);
  const ry = Math.min(155, 95 + count * 8);

  nodes.forEach((node, index) => {
    const angle = (2 * Math.PI * index) / count - Math.PI / 2;
    positions.set(node.id, {
      x: cx + rx * Math.cos(angle),
      y: cy + ry * Math.sin(angle),
    });
  });

  return positions;
}

export default function RecordGraphScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [graph, setGraph] = useState({ nodes: [], edges: [] });
  const [selectedId, setSelectedId] = useState(null);
  const [edgeFilter, setEdgeFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [statusBanner, setStatusBanner] = useState('');

  // Smooth finger pan & pinch-to-zoom state
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 290 });
  const [canvasInteracting, setCanvasInteracting] = useState(false);
  const [zoomPercent, setZoomPercent] = useState(100);
  const panAnim = useRef(new Animated.ValueXY({ x: -140, y: -65 })).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const panCurrentRef = useRef({ x: -140, y: -65 });
  const scaleCurrentRef = useRef(1);
  const panStartRef = useRef({ x: -140, y: -65 });
  const pinchStartDistRef = useRef(null);
  const pinchStartScaleRef = useRef(1);
  const hasCenteredRef = useRef(false);

  // Manual link modal state
  const [linkModalVisible, setLinkModalVisible] = useState(false);
  const [selectedTargetId, setSelectedTargetId] = useState(null);
  const [submittingLink, setSubmittingLink] = useState(false);
  const openingDocRef = useRef(false);

  // Reset graph state on logout or account switch
  useEffect(() => {
    setGraph({ nodes: [], edges: [] });
    setSelectedId(null);
    setEdgeFilter('all');
    setError(null);
    setStatusBanner('');
    setLoading(Boolean(token));
  }, [token]);

  const loadGraph = useCallback(
    async ({ isRefresh = false } = {}) => {
      if (!token) {
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else if (graph.nodes.length === 0) {
        setLoading(true);
      }
      setError(null);

      try {
        const data = await fetchRelationshipGraph(token);
        setGraph(data);
        setSelectedId((prev) =>
          prev && data.nodes.some((n) => n.id === prev)
            ? prev
            : data.nodes[0]?.id || null
        );
      } catch (err) {
        if (err?.status === 401) {
          logout?.();
          return;
        }
        setError(
          err?.message || 'Could not load document relationship graph.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, logout, graph.nodes.length]
  );

  useFocusEffect(
    useCallback(() => {
      loadGraph();
    }, [loadGraph])
  );

  const centerPanForViewport = useCallback(
    (vpWidth, vpHeight, targetScale = 1) => {
      if (!vpWidth || !vpHeight) return;
      const nextX = (vpWidth - CANVAS_WIDTH) / 2;
      const nextY = (vpHeight - CANVAS_HEIGHT) / 2;
      panCurrentRef.current = { x: nextX, y: nextY };
      scaleCurrentRef.current = targetScale;
      panAnim.setValue({ x: nextX, y: nextY });
      scaleAnim.setValue(targetScale);
      setZoomPercent(Math.round(targetScale * 100));
    },
    [panAnim, scaleAnim]
  );

  const applyZoomStep = useCallback(
    (delta) => {
      const next = Math.min(
        MAX_SCALE,
        Math.max(MIN_SCALE, +(scaleCurrentRef.current + delta).toFixed(2))
      );
      scaleCurrentRef.current = next;
      setZoomPercent(Math.round(next * 100));
      Animated.spring(scaleAnim, {
        toValue: next,
        useNativeDriver: true,
        tension: 120,
        friction: 14,
      }).start();
    },
    [scaleAnim]
  );

  const resetView = useCallback(() => {
    const defaultScale = graph.nodes.length <= 1 ? 1 : 0.9;
    const nextX = (viewportSize.width - CANVAS_WIDTH) / 2;
    const nextY = (viewportSize.height - CANVAS_HEIGHT) / 2;
    panCurrentRef.current = { x: nextX, y: nextY };
    scaleCurrentRef.current = defaultScale;
    setZoomPercent(Math.round(defaultScale * 100));
    Animated.parallel([
      Animated.spring(panAnim, {
        toValue: { x: nextX, y: nextY },
        useNativeDriver: true,
        tension: 100,
        friction: 14,
      }),
      Animated.spring(scaleAnim, {
        toValue: defaultScale,
        useNativeDriver: true,
        tension: 100,
        friction: 14,
      }),
    ]).start();
  }, [graph.nodes.length, viewportSize.width, viewportSize.height, panAnim, scaleAnim]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: (evt) => evt.nativeEvent.touches.length >= 2,
      onMoveShouldSetPanResponder: (evt, gesture) =>
        evt.nativeEvent.touches.length >= 2 ||
        Math.abs(gesture.dx) > 4 ||
        Math.abs(gesture.dy) > 4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        setCanvasInteracting(true);
        panStartRef.current = { ...panCurrentRef.current };
        const touches = evt.nativeEvent.touches;
        if (touches.length >= 2) {
          pinchStartDistRef.current = getTouchDistance(touches);
          pinchStartScaleRef.current = scaleCurrentRef.current;
        } else {
          pinchStartDistRef.current = null;
        }
      },
      onPanResponderMove: (evt, gesture) => {
        const touches = evt.nativeEvent.touches;
        if (touches.length >= 2) {
          const dist = getTouchDistance(touches);
          if (!pinchStartDistRef.current) {
            pinchStartDistRef.current = dist;
            pinchStartScaleRef.current = scaleCurrentRef.current;
            return;
          }
          const ratio = dist / pinchStartDistRef.current;
          const nextScale = Math.min(
            MAX_SCALE,
            Math.max(MIN_SCALE, pinchStartScaleRef.current * ratio)
          );
          scaleCurrentRef.current = nextScale;
          scaleAnim.setValue(nextScale);
          setZoomPercent(Math.round(nextScale * 100));
          return;
        }

        // Single-finger smooth pan
        pinchStartDistRef.current = null;
        const nextX = panStartRef.current.x + gesture.dx;
        const nextY = panStartRef.current.y + gesture.dy;
        panCurrentRef.current = { x: nextX, y: nextY };
        panAnim.setValue({ x: nextX, y: nextY });
      },
      onPanResponderRelease: () => {
        pinchStartDistRef.current = null;
        setCanvasInteracting(false);
      },
      onPanResponderTerminate: () => {
        pinchStartDistRef.current = null;
        setCanvasInteracting(false);
      },
    })
  ).current;

  const nodePositions = useMemo(
    () => computeNodePositions(graph.nodes),
    [graph.nodes]
  );

  const visibleEdges = useMemo(() => {
    if (edgeFilter === 'all') return graph.edges;
    return graph.edges.filter((e) => e.kind === edgeFilter);
  }, [graph.edges, edgeFilter]);

  const nodeMap = useMemo(
    () => new Map(graph.nodes.map((n) => [n.id, n])),
    [graph.nodes]
  );

  const selectedNode = selectedId ? nodeMap.get(selectedId) || null : null;

  const connectedEdges = useMemo(() => {
    if (!selectedId) return [];
    return visibleEdges.filter(
      (e) => e.source === selectedId || e.target === selectedId
    );
  }, [visibleEdges, selectedId]);

  const connectedNodeIds = useMemo(() => {
    const ids = new Set();
    for (const edge of connectedEdges) {
      ids.add(edge.source === selectedId ? edge.target : edge.source);
    }
    return ids;
  }, [connectedEdges, selectedId]);

  const manualLinkedIds = useMemo(() => {
    const ids = new Set();
    if (!selectedId) return ids;
    for (const edge of graph.edges) {
      if (
        edge.kind === 'manual' &&
        (edge.source === selectedId || edge.target === selectedId)
      ) {
        ids.add(edge.source === selectedId ? edge.target : edge.source);
      }
    }
    return ids;
  }, [graph.edges, selectedId]);

  const linkableTargets = useMemo(() => {
    if (!selectedId) return [];
    return graph.nodes.filter(
      (n) => n.id !== selectedId && !manualLinkedIds.has(n.id)
    );
  }, [graph.nodes, selectedId, manualLinkedIds]);

  const availableEdgeKinds = useMemo(() => {
    const kinds = new Set(graph.edges.map((e) => e.kind));
    return ['all', ...Object.keys(EDGE_LABELS).filter((k) => kinds.has(k))];
  }, [graph.edges]);

  const handleOpenDocumentDetails = async (nodeId) => {
    if (!nodeId || openingDocRef.current || !token) return;
    openingDocRef.current = true;
    try {
      const { documents } = await fetchDocumentsAndFolders(token);
      const targetDoc = documents.find((d) => d.id === nodeId);
      if (targetDoc) {
        navigation.navigate('DocumentDetails', { document: targetDoc });
      } else {
        Alert.alert(
          'Document Not Found',
          'This document could not be loaded right now.'
        );
      }
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        logout?.();
        return;
      }
      Alert.alert('Error', 'Could not open document details right now.');
    } finally {
      openingDocRef.current = false;
    }
  };

  const handleCreateManualLink = async () => {
    if (!selectedId || !selectedTargetId || submittingLink || !token) return;
    setSubmittingLink(true);
    setStatusBanner('');

    try {
      await linkDocuments(token, selectedId, selectedTargetId);
      setLinkModalVisible(false);
      setSelectedTargetId(null);
      setStatusBanner('Documents linked successfully.');
      await loadGraph({ isRefresh: true });
    } catch (err) {
      if (err?.status === 401) {
        logout?.();
        return;
      }
      Alert.alert(
        'Could Not Link Documents',
        err?.message || 'Unable to create relationship right now.'
      );
    } finally {
      setSubmittingLink(false);
    }
  };

  const handleRemoveManualLink = (edge) => {
    const otherId = edge.source === selectedId ? edge.target : edge.source;
    const otherNode = nodeMap.get(otherId);
    Alert.alert(
      'Remove Relationship',
      `Remove manual link between "${selectedNode?.title}" and "${otherNode?.title || 'document'}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await unlinkDocuments(token, selectedId, otherId);
              setStatusBanner('Manual relationship removed.');
              await loadGraph({ isRefresh: true });
            } catch (err) {
              if (err?.status === 401) {
                logout?.();
                return;
              }
              Alert.alert(
                'Could Not Remove Link',
                err?.message || 'Unable to remove relationship right now.'
              );
            }
          },
        },
      ]
    );
  };

  return (
    <ScreenContainer
      scrollable
      edges={['top']}
      scrollProps={{
        scrollEnabled: !canvasInteracting,
        refreshControl: (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadGraph({ isRefresh: true })}
            tintColor={theme.colors.primaryBlue}
          />
        ),
      }}
    >
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={20} color={theme.colors.deepNavy} />
        </Pressable>
        <View style={styles.headerText}>
          <AppText size="lg" weight="bold" color="navy">
            Record Graph
          </AppText>
          <AppText size="xs" color="secondary">
            Explore automatic and manual document connections
          </AppText>
        </View>
        <Pressable
          onPress={() => loadGraph({ isRefresh: true })}
          style={styles.refreshBtn}
          accessibilityRole="button"
          accessibilityLabel="Refresh graph"
        >
          <Ionicons name="refresh" size={18} color={theme.colors.primaryBlue} />
        </Pressable>
      </View>

      {statusBanner ? (
        <AppCard style={styles.bannerCard}>
          <AppText size="xs" weight="semibold" color="brand">
            {statusBanner}
          </AppText>
        </AppCard>
      ) : null}

      {loading ? (
        <LoadingIndicator message="Building your document relationship graph..." />
      ) : error ? (
        <AppCard style={styles.errorCard}>
          <AppText size="sm" weight="semibold" color="primary" style={styles.errorTitle}>
            Unable to load Record Graph
          </AppText>
          <AppText size="xs" color="secondary" style={styles.errorText}>
            {error}
          </AppText>
          <SecondaryButton
            title="Retry"
            onPress={() => loadGraph()}
            style={styles.retryButton}
          />
        </AppCard>
      ) : graph.nodes.length === 0 ? (
        <EmptyState
          title="No documents in graph yet"
          description="Upload documents so MngWell can connect related vehicles, holders, IDs, and folders."
          action={
            <PrimaryButton
              title="Add Document"
              onPress={() => navigation.navigate('DocumentUpload')}
            />
          }
        />
      ) : (
        <>
          {/* Filter Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipsScroll}
            contentContainerStyle={styles.chipsRow}
          >
            {availableEdgeKinds.map((kind) => {
              const active = edgeFilter === kind;
              const label = kind === 'all' ? 'All Links' : EDGE_LABELS[kind] || kind;
              return (
                <Pressable
                  key={kind}
                  onPress={() => setEdgeFilter(kind)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <AppText
                    size="xs"
                    weight="medium"
                    color={active ? 'inverse' : 'secondary'}
                  >
                    {label}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Interactive Graph Canvas */}
          <AppCard padded={false} style={styles.canvasCard}>
            <View style={styles.canvasToolbar}>
              <View style={styles.canvasStatPill}>
                <View style={styles.canvasStatDot} />
                <AppText size="xs" weight="semibold" color="navy">
                  {graph.nodes.length} {graph.nodes.length === 1 ? 'record' : 'records'} · {visibleEdges.length} {visibleEdges.length === 1 ? 'link' : 'links'}
                </AppText>
              </View>
              <View style={styles.zoomSegmented}>
                <Pressable
                  onPress={() => applyZoomStep(-0.15)}
                  style={styles.zoomSegBtn}
                  accessibilityLabel="Zoom out"
                >
                  <Ionicons name="remove" size={16} color={theme.colors.deepNavy} />
                </Pressable>
                <Pressable
                  onPress={resetView}
                  style={styles.zoomSegCenter}
                  accessibilityLabel="Reset zoom and center"
                >
                  <AppText size="xs" weight="semibold" color="brand">
                    {zoomPercent}%
                  </AppText>
                </Pressable>
                <Pressable
                  onPress={() => applyZoomStep(0.15)}
                  style={styles.zoomSegBtn}
                  accessibilityLabel="Zoom in"
                >
                  <Ionicons name="add" size={16} color={theme.colors.deepNavy} />
                </Pressable>
              </View>
            </View>

            <View
              style={styles.canvasViewport}
              onLayout={(e) => {
                const { width, height } = e.nativeEvent.layout;
                if (width > 0 && height > 0) {
                  setViewportSize({ width, height });
                  if (!hasCenteredRef.current) {
                    hasCenteredRef.current = true;
                    centerPanForViewport(
                      width,
                      height,
                      graph.nodes.length <= 1 ? 1 : 0.9
                    );
                  }
                }
              }}
              {...panResponder.panHandlers}
            >
              <Animated.View
                style={[
                  styles.canvasWorld,
                  {
                    transform: [
                      { translateX: panAnim.x },
                      { translateY: panAnim.y },
                      { scale: scaleAnim },
                    ],
                  },
                ]}
              >
                {/* Subtle spatial grid rings */}
                <View pointerEvents="none" style={styles.gridRingOuter} />
                <View pointerEvents="none" style={styles.gridRingInner} />

                {/* Connecting Edges */}
                {visibleEdges.map((edge) => {
                  const p1 = nodePositions.get(edge.source);
                  const p2 = nodePositions.get(edge.target);
                  if (!p1 || !p2) return null;

                  const dx = p2.x - p1.x;
                  const dy = p2.y - p1.y;
                  const length = Math.hypot(dx, dy);
                  const angle = Math.atan2(dy, dx);
                  const midX = (p1.x + p2.x) / 2;
                  const midY = (p1.y + p2.y) / 2;
                  const isHighlighted =
                    !selectedId ||
                    edge.source === selectedId ||
                    edge.target === selectedId;
                  const lineColor = EDGE_COLORS[edge.kind] || EDGE_COLORS.manual;

                  return (
                    <View
                      key={edge.id}
                      pointerEvents="none"
                      style={[
                        styles.edgeLine,
                        {
                          width: length,
                          left: midX - length / 2,
                          top: midY - (edge.kind === 'manual' ? 1.5 : 1),
                          height: edge.kind === 'manual' ? 3 : 2,
                          backgroundColor: lineColor,
                          opacity: isHighlighted ? 0.85 : 0.18,
                          transform: [{ rotate: `${angle}rad` }],
                        },
                      ]}
                    />
                  );
                })}

                {/* Document Nodes */}
                {graph.nodes.map((node) => {
                  const pos = nodePositions.get(node.id);
                  if (!pos) return null;

                  const isSelected = node.id === selectedId;
                  const isConnected = connectedNodeIds.has(node.id);
                  const dimmed =
                    Boolean(selectedId) && !isSelected && !isConnected;
                  const groupColor =
                    GROUP_COLORS[node.group] || GROUP_COLORS.other;

                  return (
                    <Pressable
                      key={node.id}
                      onPress={() => setSelectedId(node.id)}
                      style={[
                        styles.nodeBox,
                        {
                          left: pos.x - NODE_WIDTH / 2,
                          top: pos.y - NODE_HEIGHT / 2,
                          opacity: dimmed ? 0.45 : 1,
                        },
                        isSelected && styles.nodeSelected,
                        isConnected && !isSelected && styles.nodeConnected,
                      ]}
                    >
                      <View
                        style={[
                          styles.nodeIconBadge,
                          { backgroundColor: `${groupColor}18` },
                        ]}
                      >
                        <Ionicons
                          name={GROUP_ICONS[node.group] || GROUP_ICONS.other}
                          size={16}
                          color={groupColor}
                        />
                      </View>
                      <View style={styles.nodeTextWrap}>
                        <AppText
                          size="xs"
                          weight="semibold"
                          color={isSelected ? 'brand' : 'primary'}
                          numberOfLines={1}
                        >
                          {node.title}
                        </AppText>
                        <AppText size="xs" color="muted" numberOfLines={1}>
                          {node.docType}
                        </AppText>
                      </View>
                    </Pressable>
                  );
                })}
              </Animated.View>
            </View>
            <AppText size="xs" color="muted" style={styles.panHint}>
              Pinch to zoom · Drag to pan · Tap any node to inspect
            </AppText>
          </AppCard>

          {graph.edges.length === 0 ? (
            <AppCard style={styles.infoNoteCard}>
              <AppText size="xs" color="navy">
                No relationships detected yet. Linking related documents (like your vehicle RC and insurance, or passport and ID proofs) helps keep renewals organized together.
              </AppText>
            </AppCard>
          ) : null}

          {/* Selected Node Details & Relationships */}
          {selectedNode ? (
            <AppCard style={styles.detailsCard}>
              <View style={styles.selectedHeader}>
                <View style={styles.selectedTitleWrap}>
                  <AppText size="md" weight="bold" color="navy">
                    {selectedNode.title}
                  </AppText>
                  <AppText size="xs" color="secondary">
                    {selectedNode.docType} · {selectedNode.folderName}
                  </AppText>
                </View>
                <Pressable
                  onPress={() => handleOpenDocumentDetails(selectedNode.id)}
                  hitSlop={8}
                >
                  <AppText size="xs" weight="semibold" color="brand">
                    Open Details →
                  </AppText>
                </Pressable>
              </View>

              {selectedNode.expiryDate ||
              selectedNode.fullName ||
              selectedNode.vehicleNumber ||
              selectedNode.documentNumber ? (
                <View style={styles.metaGrid}>
                  {selectedNode.fullName ? (
                    <AppText size="xs" color="secondary">
                      Holder: {selectedNode.fullName}
                    </AppText>
                  ) : null}
                  {selectedNode.vehicleNumber ? (
                    <AppText size="xs" color="secondary">
                      Vehicle: {selectedNode.vehicleNumber}
                    </AppText>
                  ) : null}
                  {selectedNode.documentNumber ? (
                    <AppText size="xs" color="secondary">
                      ID / Ref: {selectedNode.documentNumber}
                    </AppText>
                  ) : null}
                  {selectedNode.expiryDate ? (
                    <AppText size="xs" color="secondary">
                      Expiry: {selectedNode.expiryDate}
                    </AppText>
                  ) : null}
                </View>
              ) : null}

              <View style={styles.sectionDivider} />

              <View style={styles.linksHeader}>
                <AppText size="sm" weight="semibold" color="navy">
                  Connected Records ({connectedEdges.length})
                </AppText>
                {linkableTargets.length > 0 ? (
                  <Pressable
                    onPress={() => {
                      setSelectedTargetId(linkableTargets[0]?.id || null);
                      setLinkModalVisible(true);
                    }}
                    style={styles.linkBtn}
                  >
                    <Ionicons
                      name="link-outline"
                      size={14}
                      color={theme.colors.primaryBlue}
                    />
                    <AppText size="xs" weight="semibold" color="brand">
                      Link Document
                    </AppText>
                  </Pressable>
                ) : null}
              </View>

              {connectedEdges.length === 0 ? (
                <AppText size="xs" color="secondary">
                  No connections match the current filter for this record.
                </AppText>
              ) : (
                connectedEdges.map((edge) => {
                  const otherId =
                    edge.source === selectedId ? edge.target : edge.source;
                  const otherNode = nodeMap.get(otherId);
                  if (!otherNode) return null;

                  return (
                    <View key={edge.id} style={styles.edgeRow}>
                      <Pressable
                        onPress={() => setSelectedId(otherNode.id)}
                        style={styles.edgeMain}
                      >
                        <View
                          style={[
                            styles.edgeColorDot,
                            {
                              backgroundColor:
                                EDGE_COLORS[edge.kind] || EDGE_COLORS.manual,
                            },
                          ]}
                        />
                        <View style={styles.edgeTextWrap}>
                          <AppText size="sm" weight="medium" color="primary">
                            {otherNode.title}
                          </AppText>
                          <AppText size="xs" color="secondary">
                            {edge.reason}
                          </AppText>
                        </View>
                      </Pressable>
                      {edge.kind === 'manual' ? (
                        <Pressable
                          onPress={() => handleRemoveManualLink(edge)}
                          hitSlop={8}
                          accessibilityLabel="Remove manual link"
                        >
                          <Ionicons
                            name="trash-outline"
                            size={16}
                            color={theme.colors.error}
                          />
                        </Pressable>
                      ) : null}
                    </View>
                  );
                })
              )}
            </AppCard>
          ) : null}
        </>
      )}

      {/* Manual Link Modal */}
      <Modal
        visible={linkModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setLinkModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <AppCard style={styles.modalCard}>
            <AppText size="md" weight="bold" color="navy" style={styles.modalTitle}>
              Link to &ldquo;{selectedNode?.title}&rdquo;
            </AppText>
            <AppText size="xs" color="secondary" style={styles.modalSubtitle}>
              Select another document to create a manual relationship:
            </AppText>

            <ScrollView style={styles.modalList}>
              {linkableTargets.map((target) => {
                const chosen = selectedTargetId === target.id;
                return (
                  <Pressable
                    key={target.id}
                    onPress={() => setSelectedTargetId(target.id)}
                    style={[styles.targetOption, chosen && styles.targetChosen]}
                  >
                    <View style={styles.targetInfo}>
                      <AppText size="sm" weight="medium" color="primary">
                        {target.title}
                      </AppText>
                      <AppText size="xs" color="secondary">
                        {target.docType} · {target.folderName}
                      </AppText>
                    </View>
                    {chosen ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={18}
                        color={theme.colors.primaryBlue}
                      />
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.modalActions}>
              <SecondaryButton
                title="Cancel"
                onPress={() => setLinkModalVisible(false)}
                style={styles.modalBtn}
              />
              <PrimaryButton
                title={submittingLink ? 'Linking...' : 'Confirm Link'}
                onPress={handleCreateManualLink}
                disabled={!selectedTargetId || submittingLink}
                style={styles.modalBtn}
              />
            </View>
          </AppCard>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.white,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerCard: {
    marginBottom: theme.spacing.sm,
    backgroundColor: theme.colors.lightBlue,
    borderColor: theme.colors.primaryBlue,
  },
  errorCard: {
    marginBottom: theme.spacing.md,
  },
  errorTitle: {
    marginBottom: 4,
  },
  errorText: {
    marginBottom: theme.spacing.sm,
  },
  retryButton: {
    height: 36,
    alignSelf: 'flex-start',
  },
  chipsScroll: {
    flexGrow: 0,
    marginBottom: theme.spacing.sm,
  },
  chipsRow: {
    gap: theme.spacing.xs,
    alignItems: 'center',
  },
  chip: {
    height: 32,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.white,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  chipActive: {
    backgroundColor: theme.colors.primaryBlue,
    borderColor: theme.colors.primaryBlue,
  },
  canvasCard: {
    marginBottom: theme.spacing.md,
    overflow: 'hidden',
  },
  canvasToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm + 2,
    backgroundColor: theme.colors.white,
    borderBottomWidth: theme.layout.borderWidth,
    borderBottomColor: theme.colors.border,
  },
  canvasStatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  canvasStatDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: theme.colors.primaryBlue,
  },
  zoomSegmented: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.md,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    overflow: 'hidden',
  },
  zoomSegBtn: {
    width: 32,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomSegCenter: {
    height: 30,
    minWidth: 48,
    paddingHorizontal: 8,
    borderLeftWidth: theme.layout.borderWidth,
    borderRightWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvasViewport: {
    height: 290,
    backgroundColor: '#F5F7FB',
    overflow: 'hidden',
  },
  canvasWorld: {
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
  },
  gridRingOuter: {
    position: 'absolute',
    left: CANVAS_WIDTH / 2 - 170,
    top: CANVAS_HEIGHT / 2 - 170,
    width: 340,
    height: 340,
    borderRadius: 170,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
  },
  gridRingInner: {
    position: 'absolute',
    left: CANVAS_WIDTH / 2 - 95,
    top: CANVAS_HEIGHT / 2 - 95,
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  edgeLine: {
    position: 'absolute',
  },
  nodeBox: {
    position: 'absolute',
    width: NODE_WIDTH,
    height: NODE_HEIGHT,
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    ...theme.shadows.card,
  },
  nodeSelected: {
    borderColor: theme.colors.primaryBlue,
    backgroundColor: theme.colors.lightBlue,
  },
  nodeConnected: {
    borderColor: theme.colors.deepNavy,
  },
  nodeIconBadge: {
    width: 32,
    height: 32,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeTextWrap: {
    flex: 1,
  },
  panHint: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderTopWidth: theme.layout.borderWidth,
    borderTopColor: theme.colors.border,
  },
  infoNoteCard: {
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.lightBlue,
    borderColor: theme.colors.primaryBlue,
  },
  detailsCard: {
    marginBottom: theme.spacing.lg,
  },
  selectedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
  },
  selectedTitleWrap: {
    flex: 1,
  },
  metaGrid: {
    marginTop: theme.spacing.xs,
    gap: 2,
  },
  sectionDivider: {
    height: 1,
    backgroundColor: theme.colors.border,
    marginVertical: theme.spacing.md,
  },
  linksHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.sm,
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 5,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.lightBlue,
  },
  edgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.xs,
    borderBottomWidth: theme.layout.borderWidth,
    borderBottomColor: theme.colors.border,
    gap: theme.spacing.sm,
  },
  edgeMain: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: theme.spacing.sm,
  },
  edgeColorDot: {
    width: 8,
    height: 8,
    borderRadius: theme.borderRadius.full,
  },
  edgeTextWrap: {
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 19, 49, 0.45)',
    justifyContent: 'center',
    padding: theme.spacing.lg,
  },
  modalCard: {
    maxHeight: '75%',
  },
  modalTitle: {
    marginBottom: 4,
  },
  modalSubtitle: {
    marginBottom: theme.spacing.sm,
  },
  modalList: {
    maxHeight: 260,
    marginBottom: theme.spacing.md,
  },
  targetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    marginBottom: theme.spacing.xs,
  },
  targetChosen: {
    borderColor: theme.colors.primaryBlue,
    backgroundColor: theme.colors.lightBlue,
  },
  targetInfo: {
    flex: 1,
  },
  modalActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  modalBtn: {
    flex: 1,
  },
});

