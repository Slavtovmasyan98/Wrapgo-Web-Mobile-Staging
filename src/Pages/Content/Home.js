import {View, ScrollView, Text, Image, StyleSheet} from 'react-native';
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {supabase} from "../../components/service/supabase";
import {Feather} from '@expo/vector-icons';
import {colors} from '../../styles/theme';

// COMPONENTS
import {Week} from '../../components/ui/Week';
import HowItWorks from '../../components/screens/HowItWorks';
import {StatusBar_} from '../../components/ui/statusBar';
import Map from '../../components/ui/Map';
import { StatsInfo } from '../../components/ui/StatsInfo';
// ----------------------------------------------------------

// SCREENS
import Loading from '../../components/screens/Loading';
// ----------------------------------------------------------

// UI
import {Button_} from '../../components/ui/buttons';
// ----------------------------------------------------------

// SERVICES
import {getUserDataById, getTasks, getCampaignById, getSignedContracts} from '../../components/service/service';
// ----------------------------------------------------------

const MS_PER_DAY = 1000 * 60 * 60 * 24;

const normalizeWeeklyStat = (weeklyStat) => {
    if (!weeklyStat) {
        return {distance: [], hours: []};
    }

    if (typeof weeklyStat === 'string') {
        try {
            const parsed = JSON.parse(weeklyStat);
            return {
                distance: Array.isArray(parsed?.distance) ? parsed.distance : [],
                hours: Array.isArray(parsed?.hours) ? parsed.hours : [],
            };
        } catch {
            return {distance: [], hours: []};
        }
    }

    return {
        distance: Array.isArray(weeklyStat?.distance) ? weeklyStat.distance : [],
        hours: Array.isArray(weeklyStat?.hours) ? weeklyStat.hours : [],
    };
};

const formatTaskMetric = (value, fieldName) => {
    const numericValue = Number(value) || 0;
    const normalizedFieldName = String(fieldName || '').toLowerCase();

    if (normalizedFieldName.includes('distance') || normalizedFieldName.includes('km')) {
        return `${numericValue.toFixed(1)} km`;
    }

    if (normalizedFieldName.includes('hourse') || normalizedFieldName.includes('hours')) {
        return `${numericValue.toFixed(1)} h`;
    }

    return String(numericValue.toFixed(1));
};

const parseCampaignDuration = (duration) => {
    const durationText = String(duration || '').trim().toLowerCase();
    const match = durationText.match(/^(\d+)\s*([dwmy])$/i);

    if (!match) {
        return null;
    }

    return {
        amount: Number(match[1]),
        unit: match[2].toLowerCase(),
    };
};

const addDurationToDate = (startDate, duration) => {
    const parsedDuration = parseCampaignDuration(duration);

    if (!parsedDuration || !Number.isFinite(parsedDuration.amount) || parsedDuration.amount <= 0) {
        return null;
    }

    const endDate = new Date(startDate);

    if (parsedDuration.unit === 'd') {
        endDate.setUTCDate(endDate.getUTCDate() + parsedDuration.amount);
        return endDate;
    }

    if (parsedDuration.unit === 'w') {
        endDate.setUTCDate(endDate.getUTCDate() + parsedDuration.amount * 7);
        return endDate;
    }

    if (parsedDuration.unit === 'm') {
        endDate.setUTCMonth(endDate.getUTCMonth() + parsedDuration.amount);
        return endDate;
    }

    if (parsedDuration.unit === 'y') {
        endDate.setUTCFullYear(endDate.getUTCFullYear() + parsedDuration.amount);
        return endDate;
    }

    return null;
};

const formatDateLabel = (dateValue) => {
    if (!(dateValue instanceof Date) || Number.isNaN(dateValue.getTime())) {
        return '-';
    }

    return new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    }).format(dateValue);
};

const buildContractTaskProgress = (campaign) => {
    const createdAtDate = new Date(campaign?.created_at || '');

    if (Number.isNaN(createdAtDate.getTime())) {
        return {
            value: 0,
            description: 'Campaign period is not available',
            rightText: '0%',
        };
    }

    const endDate = addDurationToDate(createdAtDate, campaign?.duration);

    if (!endDate || Number.isNaN(endDate.getTime())) {
        return {
            value: 0,
            description: 'Campaign duration is not available',
            rightText: '0%',
        };
    }

    const nowTime = Date.now();
    const startTime = createdAtDate.getTime();
    const endTime = endDate.getTime();
    const totalMs = Math.max(1, endTime - startTime);
    const elapsedMs = Math.max(0, nowTime - startTime);
    const progressPercent = Math.max(0, Math.min(100, (elapsedMs / totalMs) * 100));
    const daysLeft = Math.max(0, Math.ceil((endTime - nowTime) / MS_PER_DAY));

    return {
        value: progressPercent,
        description: `${formatDateLabel(createdAtDate)} - ${formatDateLabel(endDate)}`,
        rightText: nowTime >= endTime ? 'Completed' : `${daysLeft}d left`,
    };
};

export default function Home({setLocalPage, onSessionExpired}) {
    const [showHowItWorks, setShowHowItWorks] = React.useState(false);
    const [loading, setLoading] = React.useState(true);
    const [loadError, setLoadError] = React.useState(null);
    const [retryToken, setRetryToken] = React.useState(0);
    const [userData, setUserData] = React.useState(null);
    const [tasks, setTasks] = React.useState(null);
    const [campaign, setCampaign] = React.useState(null);
    const [signedContractStatus, setSignedContractStatus] = React.useState(null);

    const mapCoordinate = React.useMemo(() => {
        const latitude = Number(userData?.lat);
        const longitude = Number(userData?.lan);

        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
            return null;
        }

        return {
            latitude,
            longitude,
        };
    }, [userData?.lat, userData?.lan]);

    const resolvedTasks = React.useMemo(() => {
        if (!Array.isArray(tasks) || !userData) {
            return [];
        }

        return tasks.map((task) => {
            const targetColumnFromTaskTarget = String(task?.task_target || '').trim();
            const targetColumnFromLegacyField = String(task?.task_value_column_name || '').trim();

            let valueColumnName = targetColumnFromTaskTarget;

            if (!valueColumnName || !(valueColumnName in userData)) {
                valueColumnName = targetColumnFromLegacyField;
            }

            const currentValue = Number(userData?.[valueColumnName]) || 0;
            const numericTarget = Number(task?.task_target);
            const hasNumericTarget = Number.isFinite(numericTarget) && numericTarget > 0;
            const progressPercent = hasNumericTarget
                ? (currentValue / numericTarget) * 100
                : Math.max(0, Math.min(100, currentValue));

            return {
                ...task,
                valueColumnName,
                currentValue,
                taskTarget: hasNumericTarget ? numericTarget : null,
                progressPercent: Math.max(0, Math.min(100, progressPercent)),
                leftLabel: hasNumericTarget
                    ? `${formatTaskMetric(currentValue, valueColumnName)} / ${formatTaskMetric(numericTarget, valueColumnName)}`
                    : formatTaskMetric(currentValue, valueColumnName),
                rightText: hasNumericTarget
                    ? `${Math.max(0, Math.min(100, progressPercent)).toFixed(0)}%`
                    : formatTaskMetric(currentValue, valueColumnName),
            };
        });
    }, [tasks, userData]);

    const contractTaskProgress = React.useMemo(() => {
        if (!campaign) {
            return {
                value: 0,
                description: 'Campaign is not assigned',
                rightText: '0%',
            };
        }

        return buildContractTaskProgress(campaign);
    }, [campaign]);

    const normalizedSignedContractStatus = React.useMemo(
        () => String(signedContractStatus || '').trim().toLowerCase(),
        [signedContractStatus]
    );

    const hasAnySignedContract = normalizedSignedContractStatus !== '';

    const hasActiveSignedContract =
        userData?.active_contract_id != null && normalizedSignedContractStatus === 'active';

    React.useEffect(() => {
        const loadActiveCampaign = async () => {
            if (!hasActiveSignedContract) {
                setCampaign(null);
                return;
            }

            try {
                const campaignData = await getCampaignById(userData?.active_contract_id);
                setCampaign(campaignData);
            } catch (campaignError) {
                console.log('[Campaign] fetch failed:', campaignError?.message || campaignError);
                setCampaign(null);
            }
        };

        loadActiveCampaign();
    }, [hasActiveSignedContract, userData?.active_contract_id]);

    React.useEffect(() => {
        const initialize = async () => {
            try {
                setLoadError(null);
                const completed = await AsyncStorage.getItem(
                    'howItWorksCompleted'
                );

                setShowHowItWorks(completed !== 'true');

                const {
                    data: { user },
                    error: authError,
                } = await supabase.auth.getUser();

                if (authError || !user) {
                    console.log('[Home] no authenticated session, redirecting to sign-in:', authError?.message || 'no user');
                    if (typeof onSessionExpired === 'function') {
                        onSessionExpired();
                    }
                    return;
                }

                {
                    const userData = await getUserDataById(user.id);
                    const normalizedUserData = {
                        ...userData,
                        weeklyStat: normalizeWeeklyStat(userData?.weeklyStat),
                    };

                    setUserData(normalizedUserData);
                    // Add user data to the LocalStorage to get access from any screen
                    await AsyncStorage.setItem(
                        'userData',
                        JSON.stringify(normalizedUserData)
                    );

                    try {
                        const signedContracts = await getSignedContracts({email: normalizedUserData?.email});
                        const activeSignedContract = (signedContracts || []).find(
                            (row) => String(row?.status || '').trim().toLowerCase() === 'active'
                        );

                        if (activeSignedContract) {
                            setSignedContractStatus(activeSignedContract.status);
                        } else {
                            const latestStatus = signedContracts?.[0]?.status || null;
                            setSignedContractStatus(latestStatus);
                        }
                    } catch (signedContractError) {
                        console.log('[Signed contracts] fetch failed:', signedContractError?.message || signedContractError);
                        setSignedContractStatus(null);
                    }

                    try {
                        const tasks = await getTasks();
                        setTasks(tasks);
                        if (tasks.length === 0) {
                            console.log(
                                '[Tasks] empty result. Check Supabase RLS and task assignment fields (user_id/userid/driver_email/email/fleet/carid).'
                            );
                        }
                    } catch (tasksError) {
                        console.log('[Tasks] fetch failed:', tasksError?.message || tasksError);
                    }
                }
            } catch (error) {
                console.log(error);
                setLoadError(error?.message || 'Failed to load your driver data.');
            } finally {
                setLoading(false);
            }
        };

        initialize();
    }, [retryToken]);

    if (loadError) {
        return (
            <View style={styles.errorScreen}>
                <Text style={styles.errorText}>{loadError}</Text>
                <Button_ title="Retry" onPress={() => {
                    setLoading(true);
                    setLoadError(null);
                    setRetryToken((token) => token + 1);
                }} />
            </View>
        );
    }

    if (loading || !userData) {
        return <Loading />;
    }
    const text = 'Your Profile in Review, Please wait\nfor the verification process to complete.';
    return (
        <ScrollView contentContainerStyle={{paddingBottom: 16}} showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    {userData?.selfie ? (
                        <Image source={{uri: userData.selfie}} style={styles.selfie} />
                    ) : (
                        <View style={styles.selfiePlaceholder}>
                            <Feather name="user" size={20} color={colors.textSecondary} />
                        </View>
                    )}
                    <Text style={[styles.text, { marginLeft: 8 }]}>Welcome, {userData?.name || 'Driver'}</Text>
                </View>
            </View>
            <Week />
            {
                userData?.status === 'In Progress' && (
                    <StatusBar_ 
                        style={{ marginTop: 25 }}
                        title="Verification Needed"
                        description={text}
                        icon="alert-triangle"
                        color="#DC362E"
                        onPress={() => alert(text)}
                    />
                )
            }

            {(userData?.status !== 'In Progress' && hasActiveSignedContract) && (
                <>
                    {/* <Map coordinate={mapCoordinate} /> */}

                    <View>
                        <Text style={styles.sectionTitle}>Contract Forecast</Text>
                        <StatsInfo 
                            title="Contract Task"
                            value={contractTaskProgress.value}
                            description={contractTaskProgress.description}
                            rightText={contractTaskProgress.rightText}
                        />
                    </View>
                    {resolvedTasks.length > 0 && (
                        <View>
                            <Text style={styles.sectionTitle}>Bonus Tasks</Text>
                            {resolvedTasks.map((task) => (
                                <StatsInfo 
                                    key={task.id}
                                    title={task.task_name}
                                    value={task.progressPercent}
                                    description={`${task.leftLabel}`}
                                    rightText={task.rightText}
                                />
                            ))}
                        </View>
                    )}
                </>
            )}

            {userData?.status === 'In Progress' && (
                <View style={{display: 'flex', alignItems: 'center', marginTop: 20}}>
                    <Text style={styles.infoText}>Your Profile under Verification. It can take up to 48 hours.</Text>
                </View>
            )}

            {userData?.status !== 'In Progress' && hasAnySignedContract && !hasActiveSignedContract && (
                <View style={{alignItems: 'center', marginTop: 20, gap: 12}}>
                    <Text style={styles.infoText}>Your contract is waiting for the wrap. Book a service visit to continue.</Text>
                    <Button_ title="Open Contracts" onPress={() => setLocalPage('contracts')} />
                </View>
            )}

            {!hasAnySignedContract && (
                <View style={{display: 'flex', alignItems: 'center', marginTop: 20}}>
                    <Text style={styles.infoText}>You don't have a contract yet. Please contact your fleet manager.</Text>
                </View>
            )}






            {showHowItWorks && (
                <HowItWorks
                    onComplete={async () => {
                        await AsyncStorage.setItem(
                            'howItWorksCompleted',
                            'true'
                        );

                        setShowHowItWorks(false);
                    }}
                />
            )}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    text: {
        fontSize: 16,
        color: '#fff',
        fontFamily: 'LufgaRegular',
    },

    errorScreen: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 24,
        gap: 16,
    },

    errorText: {
        fontSize: 15,
        color: '#fff',
        fontFamily: 'LufgaRegular',
        textAlign: 'center',
    },

    infoText: {
        fontSize: 14,
        color: '#fff',
        fontFamily: 'LufgaRegular',
        textAlign: 'center',
    },

    header: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
    },
    selfie: {
        width: 50,
        height: 50,
        borderRadius: 25,
    },
    selfiePlaceholder: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: '#202020',
        borderWidth: 1,
        borderColor: '#151515',
        justifyContent: 'center',
        alignItems: 'center',
    },
    sectionTitle: {
        fontSize: 18,
        fontFamily: 'LufgaMedium',
        color: '#fff',
        marginTop: 20,
    },
});