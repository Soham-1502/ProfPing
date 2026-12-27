import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  StatusBar,
  Alert,
  Platform,
} from 'react-native';
import { STATUS_KEYS, groupByFloor } from '@profping/shared';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import FloatingNavbar from '../../src/components/FloatingNavbar';
import ThemedAlertModal from '../../src/components/ThemedAlertModal';
import { subscribeToLiveDirectory } from '../../src/services/directoryService';

const STATUS_STYLES = {
  [STATUS_KEYS.AVAILABLE]: { label: 'Available', color: '#15803D', background: '#DCFCE7' },
  [STATUS_KEYS.BUSY]: { label: 'Busy', color: '#B45309', background: '#FEF3C7' },
  [STATUS_KEYS.IN_LECTURE]: { label: 'In Lecture', color: '#1D4ED8', background: '#DBEAFE' },
  [STATUS_KEYS.OFF_CAMPUS]: { label: 'Off Campus', color: '#B91C1C', background: '#FEE2E2' },
};

const styleFor = (person) => STATUS_STYLES[person.status?.state] || STATUS_STYLES[STATUS_KEYS.OFF_CAMPUS];

export default function StudentMapsPage() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

  const [directory, setDirectory] = useState([]);
  const [selectedFloor, setSelectedFloor] = useState(null);
  const [selectedUid, setSelectedUid] = useState(null);

  useEffect(() => subscribeToLiveDirectory(setDirectory), []);

  // Themed Alert State
  const [alertConfig, setAlertConfig] = useState({
    visible: false,
    title: '',
    message: '',
    type: 'info',
    icon: null,
    primaryText: 'OK',
    secondaryText: null,
    onPrimaryPress: null,
    onSecondaryPress: null,
  });

  const showAlert = (config) => {
    setAlertConfig({
      visible: true,
      title: config.title || '',
      message: config.message || '',
      type: config.type || 'info',
      icon: config.icon || null,
      primaryText: config.primaryText || 'OK',
      secondaryText: config.secondaryText || null,
      onPrimaryPress: config.onPrimaryPress || null,
      onSecondaryPress: config.onSecondaryPress || null,
    });
  };

  const closeAlert = () => {
    setAlertConfig((prev) => ({ ...prev, visible: false }));
  };

  if (!fontsLoaded) {
    return (
      <View style={styles.loadingRoot}>
        <StatusBar barStyle="dark-content" backgroundColor="#FAF8FE" />
      </View>
    );
  }

  const floors = groupByFloor(directory);
  const current = floors.find((f) => f.floor === selectedFloor) || floors[0];
  const selected = current?.people.find((p) => p.uid === selectedUid) || current?.people[0];

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#FAF8FE" />

      {/* ── TOP HEADER BAR ─────────────────────────────────────────── */}
      <View style={styles.topHeader}>
        <View style={styles.titleBlock}>
          <View style={styles.headerTag}>
            <Text style={styles.headerTagText}>FACULTY LOCATION</Text>
          </View>
          <Text style={styles.screenTitle}>Cabins</Text>
        </View>

        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() =>
            showAlert({
              title: 'Self-Reported Presence',
              message: 'Cabins come from the faculty directory. The status is what each person last shared; it is not location tracking.',
              type: 'info',
              icon: 'location-outline',
              primaryText: 'Understood',
            })
          }
          activeOpacity={0.7}
        >
          <Ionicons name="information-circle-outline" size={19} color="#4326B6" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.mainScroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── SELF-REPORTED PRESENCE BANNER ───────────────────────── */}
        <View style={styles.presenceNoticeCard}>
          <Ionicons name="information-circle" size={18} color="#4326B6" style={{ marginRight: 8 }} />
          <Text style={styles.presenceNoticeText}>
            Each card shows a faculty cabin and the status that person last shared.
          </Text>
        </View>

        {!current && <Text style={styles.emptyText}>No faculty cabins have been added yet.</Text>}

        {current && (
          <>
            {/* ── FLOOR SELECTOR CHIPS ─────────────────────────────── */}
            <View style={styles.floorSelectorRow}>
              {floors.map(({ floor }) => {
                const isSelected = current.floor === floor;
                return (
                  <TouchableOpacity
                    key={floor}
                    style={[styles.floorChip, isSelected && styles.floorChipActive]}
                    onPress={() => setSelectedFloor(floor)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.floorChipText, isSelected && styles.floorChipTextActive]}>{floor}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* ── LOCATION BANNER ──────────────────────────────────── */}
            <View style={styles.locationBanner}>
              <View style={styles.locationBannerLeft}>
                <MaterialCommunityIcons name="office-building" size={17} color="#4326B6" />
                <Text style={styles.locationBannerTitle}>{current.floor}</Text>
              </View>
              <View style={styles.liveSensorBadge}>
                <View style={styles.liveSensorDot} />
                <Text style={styles.liveSensorText}>Live Status</Text>
              </View>
            </View>

            {/* ── CABIN GRID ───────────────────────────────────────── */}
            <View style={styles.mapGraphicCard}>
              <View style={styles.mapGridRow}>
                {current.people.map((person) => {
                  const status = styleFor(person);
                  return (
                    <TouchableOpacity
                      key={person.uid}
                      style={[styles.mapRoomBox, selected.uid === person.uid && styles.mapRoomActive]}
                      onPress={() => setSelectedUid(person.uid)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.mapDeskNum}>{person.cabin}</Text>
                      <Text style={styles.mapProfName}>{person.name}</Text>
                      <View style={[styles.mapStatusPill, { backgroundColor: status.background }]}>
                        <Text style={[styles.mapStatusPillText, { color: status.color }]}>{status.label}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* ── SELECTED CABIN CARD ──────────────────────────────── */}
            <View style={styles.selectedActionCard}>
              <View style={styles.selectedActionTop}>
                <View style={styles.selectedActionIconBox}>
                  <Ionicons name="location" size={18} color="#4326B6" />
                </View>
                <View style={styles.selectedActionInfo}>
                  <Text style={styles.selectedActionTitle}>{selected.name} • {selected.cabin}</Text>
                  <Text style={styles.selectedActionSub}>
                    {[selected.floor, selected.wing].filter(Boolean).join(', ')}
                  </Text>
                  {!!selected.status?.message && (
                    <Text style={styles.selectedActionSub}>{selected.status.message}</Text>
                  )}
                </View>
              </View>
            </View>
          </>
        )}

        <View style={{ height: 110 }} />
      </ScrollView>

      {/* ── THEMED INSTITUTIONAL ALERT MODAL ───────────────────────── */}
      <ThemedAlertModal {...alertConfig} onClose={closeAlert} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FAF8FE', // Whisper Violet Canvas
  },
  loadingRoot: {
    flex: 1,
    backgroundColor: '#FAF8FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  topHeader: {
    backgroundColor: '#FAF8FE',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 62 : 46,
    paddingBottom: 12,
    paddingHorizontal: 20,
  },
  titleBlock: {
    flex: 1,
    marginLeft: 0,
  },
  headerTag: {
    backgroundColor: '#EDE9FE',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    alignSelf: 'flex-start',
    marginBottom: 2,
  },
  headerTagText: {
    fontFamily: 'Inter_700Bold',
    fontWeight: '700',
    fontSize: 9.5,
    color: '#4326B6',
    letterSpacing: 0.5,
  },
  screenTitle: {
    fontFamily: 'Inter_800ExtraBold',
    fontWeight: '800',
    fontSize: 20,
    color: '#2E1065',
    letterSpacing: -0.4,
  },
  actionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainScroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 110,
  },

  // Presence notice
  presenceNoticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F3FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  presenceNoticeText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 11.5,
    color: '#4326B6',
    flex: 1,
    lineHeight: 16,
  },

  // Floor selector
  floorSelectorRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  floorChip: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 9999,
    paddingVertical: 9,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  floorChipActive: {
    backgroundColor: '#4326B6',
    borderColor: '#4326B6',
  },
  floorChipText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
    color: '#475569',
  },
  floorChipTextActive: {
    color: '#FFFFFF',
  },

  // Location banner
  locationBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#EDE9FE',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DDD6FE',
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 14,
  },
  locationBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  locationBannerTitle: {
    fontFamily: 'Inter_700Bold',
    fontWeight: '700',
    fontSize: 13,
    color: '#1E1B4B',
  },
  liveSensorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    borderRadius: 9999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  liveSensorDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#16A34A',
    marginRight: 4,
  },
  liveSensorText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 10.5,
    color: '#15803D',
  },

  // Map card
  mapGraphicCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 14,
    shadowColor: '#1A191F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  mapGridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  mapRoomBox: {
    flexGrow: 1,
    flexBasis: '30%',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    alignItems: 'center',
  },
  mapRoomActive: {
    backgroundColor: '#F5F3FF',
    borderColor: '#4326B6',
    borderWidth: 1.5,
  },
  mapDeskNum: {
    fontFamily: 'Inter_700Bold',
    fontSize: 9.5,
    color: '#64748B',
    marginBottom: 3,
  },
  mapProfName: {
    fontFamily: 'Inter_700Bold',
    fontSize: 11.5,
    color: '#1A191F',
    textAlign: 'center',
    marginBottom: 6,
  },
  mapStatusPill: {
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  mapStatusPillText: {
    fontSize: 9.5,
    fontWeight: '700',
  },
  emptyText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    paddingVertical: 30,
  },

  // Selected Action Card
  selectedActionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 12,
    shadowColor: '#1A191F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  selectedActionTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectedActionIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EDE9FE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  selectedActionInfo: {
    flex: 1,
  },
  selectedActionTitle: {
    fontFamily: 'Inter_700Bold',
    fontWeight: '700',
    fontSize: 14,
    color: '#1A191F',
  },
  selectedActionSub: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
});
