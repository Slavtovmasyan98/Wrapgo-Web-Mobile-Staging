import {View, Text, StyleSheet, ActivityIndicator} from 'react-native';
import React from 'react';
import {colors, spacing, typography} from '../../styles/theme';
import {Feather} from '@expo/vector-icons';

// COMPONENTS
import {ProgressBar} from '../../components/ui/ProgressBar';
import {TopControl} from '../../components/ui/topControl';
import {Button_} from '../../components/ui/buttons';
import {FormScroll} from '../../components/ui/layout';
import {supabase} from '../../components/service/supabase';
// ------------------------------------------------------------------------

// SERVICE
import {
    uploadImageToStorage,
    updateVehicleData,
    finalizeAuthAccount,
    finalizeDriverRegistration,
    ensureVerificationSession,
} from '../../components/service/service';
// ------------------------------------------------------------------------

// CONTENT
import DriverInfo from './DriverInfo';
import VehicleType from './VehicleType';
import VehicleInfo from './VehicleInfo';
import VehicleDocuments from './VehicleDocuments';
import VehiclePhoto from './VehiclePhoto';
import SelfieScreen from './Selfie';
import Success from '../../components/screens/Success';
// ------------------------------------------------------------------------

const STORAGE_BUCKET = 'documents';
const STEP = {INFO: 0, OWNERSHIP: 1, VEHICLE: 2, DOCUMENTS: 3, SELFIE: 4, DONE: 5, CONFIRM_EMAIL: 6};

export default function VereficationContent({setPage, signUpInfo}) {
    const [currentScreen, setCurrentScreen] = React.useState(STEP.INFO);
    const [validationErrors, setValidationErrors] = React.useState({});
    const [selfieUploading, setSelfieUploading] = React.useState(false);
    const [selfieError, setSelfieError] = React.useState('');
    const isSubmittingRef = React.useRef(false);
    const uploadedSelfieRef = React.useRef({localUri: null, publicUrl: null});
    const [sessionState, setSessionState] = React.useState({loading: true, error: ''});

    // Verification steps (OTP lookup, document/selfie upload) need an authenticated
    // session for RLS before the real account exists, so start one up front.
    const bootstrapSession = React.useCallback(async () => {
        setSessionState({loading: true, error: ''});
        try {
            await ensureVerificationSession();
            setSessionState({loading: false, error: ''});
        } catch (err) {
            console.log('Verification session error:', err);
            setSessionState({
                loading: false,
                error: err?.message || 'Could not start a secure session. Please try again.',
            });
        }
    }, []);

    React.useEffect(() => {
        bootstrapSession();
    }, [bootstrapSession]);

    const [collectedData, setCollectedData] = React.useState({
        fullName: signUpInfo.fullName || '',
        email: signUpInfo.email || '',
        password: signUpInfo.password || '',
        phoneNumber: '',
        birthDate: '',
        vehicleType: '',
        ownVehicle: false,
        otherVehicle: false,
        vehicleMake: '',
        vehicleModel: '',
        vehicleYear: '',
        vehicleRegistrationDoc: {
            frontView: null,
            backView: null,
        },
        vehiclePhoto: {
            leftSide: null,
            rightSide: null,
        },
        selfie: null,
        selfieLocalUri: null,
        otp: '',
    });

    const validateCurrentScreen = () => {
        const nextErrors = {};

        if (currentScreen === STEP.INFO) {
            const phoneDigits = String(collectedData.phoneNumber || '').replace(/\D/g, '');

            if (!collectedData.fullName?.trim()) {
                nextErrors.fullName = 'Full name is required';
            }
            if (!collectedData.email?.trim()) {
                nextErrors.email = 'Email is required';
            }
            if (phoneDigits.length < 11) {
                nextErrors.phoneNumber = 'Enter a valid phone number';
            }
            if (!collectedData.birthDate?.trim()) {
                nextErrors.birthDate = 'Date of birth is required';
            }
        }

        if (currentScreen === STEP.OWNERSHIP) {
            if (!collectedData.ownVehicle && !collectedData.otherVehicle) {
                nextErrors.vehicleType = 'Select at least one option';
            }
            if (collectedData.otherVehicle && !collectedData.vehicleMake) {
                nextErrors.vehicleType = 'Enter a valid invite code';
            }
        }

        if (currentScreen === STEP.DOCUMENTS) {
            const frontView = collectedData.vehicleRegistrationDoc?.frontView;
            const backView = collectedData.vehicleRegistrationDoc?.backView;
            if (!frontView || !backView) {
                nextErrors.vehicleRegistrationDoc = 'Take photos of the front and back of the vehicle registration';
            }
        }

        if (currentScreen === STEP.SELFIE) {
            if (!collectedData.selfieLocalUri) {
                nextErrors.selfie = 'Please take a selfie to continue';
            }
        }

        setValidationErrors(nextErrors);
        return Object.keys(nextErrors).length === 0;
    };

    const handleContinue = async () => {
        if (isSubmittingRef.current) return;
        if (!validateCurrentScreen()) return;

        if (currentScreen === STEP.SELFIE) {
            isSubmittingRef.current = true;
            setSelfieError('');
            setSelfieUploading(true);

            try {
                // Reuse the already-uploaded selfie if the user is retrying without
                // retaking the photo, so we never upload duplicate selfie files.
                let selfieUrl = collectedData.selfie;
                if (!selfieUrl || uploadedSelfieRef.current.localUri !== collectedData.selfieLocalUri) {
                    const {data: {user}} = await supabase.auth.getUser();
                    const storagePath = `vehicle-documents/${user.id}/selfie-${Date.now()}.jpg`;

                    const result = await uploadImageToStorage({
                        uri: collectedData.selfieLocalUri,
                        storagePath,
                        bucket: STORAGE_BUCKET,
                        contentType: 'image/jpeg',
                    });

                    selfieUrl = result.publicUrl;
                    uploadedSelfieRef.current = {localUri: collectedData.selfieLocalUri, publicUrl: selfieUrl};
                    setCollectedData((current) => ({...current, selfie: selfieUrl}));
                }

                // The Auth account and driver record are NOT created here yet -
                // only once the user presses "Go to Home" on the next screen.
                setCurrentScreen(STEP.DONE);
            } catch (err) {
                console.log(err);
                setSelfieError(err?.message || 'Failed to upload selfie. Please try again.');
            } finally {
                setSelfieUploading(false);
                isSubmittingRef.current = false;
            }
            return;
        }

        if (currentScreen < STEP.SELFIE) {
            setCurrentScreen(currentScreen + 1);
            return;
        }

        if (currentScreen === STEP.DONE) {
            isSubmittingRef.current = true;
            setSelfieError('');
            setSelfieUploading(true);

            try {
                // The real Auth account and final registration data are only
                // created here, when the user presses "Go to Home".
                const authUser = await finalizeAuthAccount(collectedData.email, collectedData.password);
                const finalData = {...collectedData};

                await finalizeDriverRegistration(authUser.id, finalData);
                await updateVehicleData(finalData.otp, finalData);

                // Claim the vehicle to mark it as used
                const {data: claimed, error: claimError} = await supabase.rpc('claim_vehicle', {code: finalData.otp});
                if (claimError || !claimed?.length) throw new Error('This vehicle is no longer available.');

                // Check if email needs confirmation
                if (authUser.email_confirmed_at === null) {
                    setCurrentScreen(STEP.CONFIRM_EMAIL);
                } else {
                    setPage('content');
                }
            } catch (err) {
                console.log(err);
                setSelfieError(err?.message || 'Failed to complete registration. Please try again.');
            } finally {
                setSelfieUploading(false);
                isSubmittingRef.current = false;
            }
            return;
        }

        if (currentScreen === STEP.CONFIRM_EMAIL) {
            setPage('content');
        }
    };

    const selfieValidationErrors = React.useMemo(() => ({
        ...validationErrors,
        selfie: validationErrors.selfie || selfieError || undefined,
    }), [validationErrors, selfieError]);

    if (sessionState.loading) {
        return (
            <View style={[styles.screen, styles.centered]}>
                <ActivityIndicator color={colors.accent} />
                <Text style={styles.message}>Preparing verification...</Text>
            </View>
        );
    }

    if (sessionState.error) {
        return (
            <View style={[styles.screen, styles.centered]}>
                <Text style={styles.title}>Unable to start verification</Text>
                <Text style={styles.message}>{sessionState.error}</Text>
                <View style={{marginTop: spacing.lg, width: '100%'}}>
                    <Button_ title="Retry" onPress={bootstrapSession} />
                </View>
            </View>
        );
    }

    return (
        <View style={styles.screen}>
            <View style={{position: 'relative', height: 50, marginBottom: 20}}>
                <TopControl title="Driver Verification" setLocalPage={() => currentScreen <= STEP.INFO ? setPage('signupandsignin') : setCurrentScreen(currentScreen - 1)}/>
            </View>
            <ProgressBar step={5} activeStep={currentScreen} />
            <Text style={styles.screenText}>
                {currentScreen === STEP.INFO && 'Personal Info'}
                {currentScreen === STEP.OWNERSHIP && 'Vehicle Ownership'}
                {currentScreen === STEP.VEHICLE && 'Vehicle Information'}
                {currentScreen === STEP.DOCUMENTS && 'Vehicle Documentation'}
                {currentScreen === STEP.SELFIE && 'Selfie'}
            </Text>

            <View style={styles.body}>
            {currentScreen === STEP.INFO && (
                <DriverInfo
                    collectedData={collectedData}
                    setCollectedData={setCollectedData}
                    validationErrors={validationErrors}
                />
            )}
            {currentScreen === STEP.OWNERSHIP && (
                <FormScroll>
                    <VehicleType
                        collectedData={collectedData}
                        setCollectedData={setCollectedData}
                        validationErrors={validationErrors}
                    />
                </FormScroll>
            )}
            {currentScreen === STEP.VEHICLE && (
                <FormScroll>
                    <VehicleInfo
                        collectedData={collectedData}
                        setCollectedData={setCollectedData}
                        validationErrors={validationErrors}
                    />
                </FormScroll>
            )}
            {currentScreen === STEP.DOCUMENTS && (
                <FormScroll>
                    <VehicleDocuments
                        collectedData={collectedData}
                        setCollectedData={setCollectedData}
                        validationErrors={validationErrors}
                    />
                </FormScroll>
            )}
            {currentScreen === STEP.SELFIE && (
                <>
                    <Text style={styles.selfieNotice}>Selfie is required to complete registration.</Text>
                    <SelfieScreen
                        collectedData={collectedData}
                        setCollectedData={setCollectedData}
                        validationErrors={selfieValidationErrors}
                    />
                </>
            )}

            {currentScreen === STEP.DONE && (
                <>
                    <Success
                        title="Selfie Captured"
                        description="Press Go to Home to finish creating your account."
                    />
                    {selfieError ? <Text style={styles.selfieNotice}>{selfieError}</Text> : null}
                </>
            )}

            {currentScreen === STEP.CONFIRM_EMAIL && (
                <>
                    <Success
                        title="Email Confirmation"
                        description="Please check your email and confirm your address before continuing."
                    />
                    {selfieError ? <Text style={styles.selfieNotice}>{selfieError}</Text> : null}
                </>
            )}
            </View>

            <View style={styles.footer}>
                <Button_
                    title={selfieUploading ? (currentScreen === STEP.DONE || currentScreen === STEP.CONFIRM_EMAIL ? 'Finishing...' : 'Uploading...') : currentScreen === STEP.DONE || currentScreen === STEP.CONFIRM_EMAIL ? 'Go to Home' : 'Continue'}
                    onPress={handleContinue}
                    disabled={selfieUploading}
                />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        marginTop: spacing.xl,
        paddingHorizontal: spacing.lg,
    },
    body: {
        flex: 1,
        minHeight: 0,
    },
    footer: {
        paddingTop: spacing.md,
        paddingBottom: spacing.lg,
    },
    centered: {
        justifyContent: 'center',
        alignItems: 'center',
    },
    content: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    title: {
        fontSize: typography.xl,
        fontWeight: 'bold',
        color: colors.textPrimary,
        marginTop: spacing.lg,
    },
    message: {
        fontSize: typography.sizeMd,
        color: colors.textSecondary,
        textAlign: 'center',
        marginTop: spacing.md,
    },
    screenText: {
        fontSize: typography.sizeLg,
        color: colors.textPrimary,
        marginBottom: spacing.lg,
        fontFamily: typography.familyRegular,
        textAlign: 'center',
    },
    selfieNotice: {
        fontSize: typography.sizeSm,
        color: colors.textSecondary,
        fontFamily: typography.familyRegular,
        textAlign: 'center',
        marginBottom: spacing.md,
    },
});
