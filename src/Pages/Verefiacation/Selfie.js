import React, {useEffect, useRef, useState} from 'react';
import {
  View,
  TouchableOpacity,
  Text,
  Image,
  StyleSheet,
  Linking,
  Alert,
  AppState,
} from 'react-native';
import {CameraView, useCameraPermissions} from 'expo-camera';
import {colors, spacing, typography} from '../../styles/theme';
import {Button_} from '../../components/ui/buttons';

export default function SelfieScreen({collectedData, setCollectedData, validationErrors}) {
    const [permission, requestPermission, getPermission] = useCameraPermissions();
    const cameraRef = useRef(null);
    const autoRequested = useRef(false);

    const [photo, setPhoto] = useState(collectedData?.selfieLocalUri || null);
    const [cameraTextState, setCameraTextState] = useState(true);
    const [captureError, setCaptureError] = useState('');

    const requestCameraAccess = React.useCallback(async () => {
        try {
            const result = await requestPermission();
            if (!result.granted) {
                // Permission denied
            }
        } catch (error) {
            setCaptureError(error?.message || 'Could not request camera access.');
        }
    }, [requestPermission]);

    useEffect(() => {
        if (permission?.status === 'undetermined' && !autoRequested.current) {
            autoRequested.current = true;
            requestCameraAccess();
        }
    }, [permission?.status, requestCameraAccess]);

    useEffect(() => {
        const subscription = AppState.addEventListener('change', (state) => {
            if (state === 'active') {
                getPermission().catch((error) => {
                    setCaptureError(error?.message || 'Could not check camera access.');
                });
            }
        });
        return () => subscription.remove();
    }, [getPermission]);

    useEffect(() => {
        const timer = setTimeout(() => setCameraTextState(false), 5000);
        return () => clearTimeout(timer);
    }, []);

    const takeSelfie = async () => {
        if (!cameraRef.current) return;
        setCaptureError('');
        try {
            const result = await cameraRef.current.takePictureAsync({quality: 0.8});
            if (!result?.uri) {
                throw new Error('No photo was captured.');
            }
            setPhoto(result.uri);
            setCollectedData({...collectedData, selfieLocalUri: result.uri, selfie: null});
        } catch (error) {
            setCaptureError(error?.message || 'Failed to take the selfie. Please try again.');
        }
    };

    const retake = () => {
        setCaptureError('');
        setPhoto(null);
        setCollectedData({...collectedData, selfieLocalUri: null, selfie: null});
    };

    if (!permission) return null;

    if (!permission.granted) {
        return (
            <View style={styles.center}>
                <Text style={styles.permissionTitle}>Camera access is required</Text>
                <Text style={styles.permissionText}>
                    A selfie is mandatory to complete your registration. Grant camera access to continue.
                </Text>
                {permission.canAskAgain ? (
                    <Button_ title="Grant Camera Access" onPress={requestCameraAccess} style={{marginTop: spacing.lg}} />
                ) : (
                    <Button_ title="Open Settings" onPress={() => Linking.openSettings().catch(() => {})} style={{marginTop: spacing.lg}} />
                )}
            </View>
        );
    }

    return (
        <View style={styles.container}>
            {!photo ? (
                <>
                    <CameraView ref={cameraRef} style={styles.camera} facing="front" />
                    <View style={styles.frame}>
                        <View style={[styles.corner, styles.topLeft]} />
                        <View style={[styles.corner, styles.topRight]} />
                        <View style={[styles.corner, styles.bottomLeft]} />
                        <View style={[styles.corner, styles.bottomRight]} />
                        {cameraTextState && (
                            <Text style={styles.textInCamera}>
                                Scan your face to verify your identity
                            </Text>
                        )}
                    </View>
                    {captureError ? <Text style={styles.errorText}>{captureError}</Text> : null}
                    <TouchableOpacity style={styles.captureButton} onPress={takeSelfie}>
                        <View style={styles.innerCircle} />
                    </TouchableOpacity>
                </>
            ) : (
                <>
                    <Image source={{uri: photo}} style={styles.preview} />
                    {validationErrors?.selfie ? (
                        <Text style={styles.errorText}>{validationErrors.selfie}</Text>
                    ) : null}
                    <TouchableOpacity style={styles.retakeButton} onPress={retake}>
                        <Text style={styles.buttonText}>Again</Text>
                    </TouchableOpacity>
                </>
            )}
        </View>
    );
}

const SIZE = 280;
const CORNER = 40;
const BORDER = 4;
const COLOR = '#00FF66';

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  camera: {
    flex: 1,
  },
  preview: {
    flex: 1,
  },
  captureButton: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  innerCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.accent,
  },
  retakeButton: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
    backgroundColor: colors.background,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
    borderRadius: spacing.md,
  },
  buttonText: {
    fontFamily: typography.familyRegular,
    color: colors.textPrimary,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  permissionTitle: {
    color: colors.textPrimary,
    fontFamily: typography.familyBold,
    fontSize: typography.sizeLg,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  permissionText: {
    color: colors.textSecondary,
    fontFamily: typography.familyRegular,
    fontSize: typography.sizeMd,
    textAlign: 'center',
  },
  permissionButton: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
    borderRadius: spacing.md,
    backgroundColor: colors.surfaceMuted,
  },
  frame: {
    width: SIZE,
    height: SIZE,
    alignSelf: 'center',
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{translateX: '-50%'}, {translateY: '-50%'}],
    justifyContent: 'center',
    alignItems: 'center',
  },
  corner: {
    position: 'absolute',
    width: CORNER,
    height: CORNER,
    borderColor: COLOR,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: BORDER,
    borderLeftWidth: BORDER,
    borderTopLeftRadius: 18,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: BORDER,
    borderRightWidth: BORDER,
    borderTopRightRadius: 18,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: BORDER,
    borderLeftWidth: BORDER,
    borderBottomLeftRadius: 18,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: BORDER,
    borderRightWidth: BORDER,
    borderBottomRightRadius: 18,
  },
  textInCamera: {
    fontFamily: typography.familyRegular,
    color: colors.textPrimary,
    fontSize: typography.sizeSm,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  errorText: {
    position: 'absolute',
    top: spacing.lg,
    alignSelf: 'center',
    color: colors.error,
    fontFamily: typography.familyRegular,
    fontSize: typography.sizeSm,
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
});
