import {View, Text, StyleSheet, Image, Alert} from "react-native";
import React, {useEffect} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {colors} from "../../styles/theme";

import {MapMark} from '../Icons';
import {Button_} from "../ui/buttons";
import {ServiceDateTimePicker} from "../ui/ServiceDateTimePicker";
import {Selector_} from "../ui/selectors";

import {getServiceLocation, sendServiceVisit, getRegisteredServiceVisit} from "../service/service";
import {buildCoordinate, openServiceNavigation} from "../../utils/serviceNavigation";

const formatDateTime = (value) => {
    const safeValue = value instanceof Date ? value : new Date();

    const day = String(safeValue.getDate()).padStart(2, '0');
    const month = String(safeValue.getMonth() + 1).padStart(2, '0');
    const year = safeValue.getFullYear();

    const formattedTime = safeValue.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
    });

    return `${day}/${month}/${year} ${formattedTime}`;
};

const pickValue = (...values) => {
    for (const value of values) {
        if (value == null) {
            continue;
        }

        const normalized = String(value).trim();

        if (normalized) {
            return normalized;
        }
    }

    return 'Not specified';
};

const normalizeServiceOptions = (services) => (Array.isArray(services) ? services : [])
    .map((service, index) => ({
        value: String(service?.id ?? service?.service_id ?? service?.name ?? index),
        label: String(service?.name ?? service?.title ?? service?.city ?? `Service ${index + 1}`),
        coordinate: buildCoordinate(service),
        raw: service,
    }));

export const ServiceVisit = ({contract}) => {
    const [serviceLocation, setServiceLocation] = React.useState([]);
    const [selectedService, setSelectedService] = React.useState(null);
    const [visitDateTime, setVisitDateTime] = React.useState(new Date());
    const [serviceLocationError, setServiceLocationError] = React.useState(null);
    const [isServiceLocationLoading, setIsServiceLocationLoading] = React.useState(true);
    const [isSubmitting, setIsSubmitting] = React.useState(false);
    const [isRegistered, setIsRegistered] = React.useState(false);

    const serviceOptions = React.useMemo(() => normalizeServiceOptions(serviceLocation), [serviceLocation]);
    const selectedServiceOption = React.useMemo(
        () => serviceOptions.find((option) => option.raw === selectedService) || serviceOptions[0] || null,
        [selectedService, serviceOptions]
    );

    useEffect(() => {
        let isMounted = true;

        const fetchServiceLocation = async () => {
            try {
                const location = await getServiceLocation();

                if (!isMounted) {
                    return;
                }

                const normalizedLocation = Array.isArray(location)
                    ? location
                    : Array.isArray(location?.data)
                        ? location.data
                        : location
                            ? [location]
                            : [];

                setServiceLocation(normalizedLocation);
                setSelectedService((currentService) => currentService || normalizedLocation[0] || null);
                setServiceLocationError(null);
            } catch (error) {
                if (!isMounted) {
                    return;
                }

                console.warn('Failed to load wrap_services:', error);
                setServiceLocation([]);
                setServiceLocationError(error?.message || 'Failed to load services.');
            } finally {
                if (isMounted) {
                    setIsServiceLocationLoading(false);
                }
            }
        };

        fetchServiceLocation();

        return () => {
            isMounted = false;
        };
    }, [contract]);

    useEffect(() => {
        let isMounted = true;

        if (!contract?.contract_id) {
            setIsRegistered(false);
            return undefined;
        }

        getRegisteredServiceVisit({contractId: contract.contract_id})
            .then((visit) => {
                if (!isMounted || !visit) {
                    return;
                }

                setIsRegistered(true);
                setVisitDateTime(new Date(visit.visit_at));
                const registeredService = serviceLocation.find((s) => String(s.id) === String(visit.service_id));
                if (registeredService) {
                    setSelectedService(registeredService);
                }
            })
            .catch((error) => console.warn('Failed to check service visit:', error?.message || error));

        return () => {
            isMounted = false;
        };
    }, [contract?.contract_id, serviceLocation]);

    const handleOpenMap = React.useCallback(async () => {
        try {
            await openServiceNavigation(selectedService || serviceLocation[0]);
        } catch (error) {
            Alert.alert('Map unavailable', error?.message || 'Could not open the map.');
        }
    }, [selectedService, serviceLocation]);

    const handleSendServiceVisit = React.useCallback(async () => {
        if (isSubmitting) {
            return;
        }

        const targetService = selectedService || serviceLocation[0] || null;

        if (!targetService) {
            Alert.alert('Service not selected', 'Please select a service first.');
            return;
        }

        setIsSubmitting(true);

        try {
            await sendServiceVisit({
                serviceId: targetService.id,
                contractId: contract?.contract_id,
                visitAt: visitDateTime,
            });

            setIsRegistered(true);
            Alert.alert('Success', 'Service visit details sent successfully.');
        } catch (error) {
            console.warn('Failed to send service visit details:', error);
            Alert.alert('Send failed', error?.message || 'Could not send service visit details.');
        } finally {
            setIsSubmitting(false);
        }
    }, [contract, isSubmitting, selectedService, serviceLocation, visitDateTime]);

    if (!contract) {
        return (
            <View style={styles.container}>
                <Text style={styles.title}>Service Visit Contracts</Text>
                <Text style={styles.secondaryText}>No service visit contract found yet.</Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <View style={styles.scrollContent}>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
                <Image source={{uri: contract.document}} style={styles.image} />
                <View>
                    <Text style={styles.title}>{contract.name}</Text>
                    <Text style={styles.secondaryText}>{contract.city}</Text>
                </View>
            </View>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10}}>
                <MapMark style={{marginTop: 10}} width={20} height={20} fill={colors.primary} />
                <Text style={styles.secondaryText}>Service Center Location</Text>
            </View>
            <Selector_
                label="Select service"
                options={serviceOptions}
                value={selectedServiceOption}
                onValueChange={(option) => setSelectedService(option.raw)}
            />
            {isServiceLocationLoading ? (
                <Text style={styles.secondaryText}>Loading services...</Text>
            ) : null}
            {serviceLocationError ? (
                <Text style={styles.errorText}>{serviceLocationError}</Text>
            ) : null}

            {isRegistered ? (
                <Text style={styles.secondaryText}>Visit: {formatDateTime(visitDateTime)}</Text>
            ) : (
                <ServiceDateTimePicker
                    label="Date and time"
                    value={visitDateTime}
                    onChange={setVisitDateTime}
                    minimumDate={new Date()}
                />
            )}

            {isRegistered ? (
                <Button_
                    title="Open Map"
                    onPress={handleOpenMap}
                    disabled={serviceLocation.length === 0}
                    style={styles.submitButton}
                />
            ) : (
                <Button_
                    title={isSubmitting ? 'Sending...' : 'Send to service'}
                    onPress={handleSendServiceVisit}
                    disabled={isSubmitting || isServiceLocationLoading || serviceLocation.length === 0}
                    style={styles.submitButton}
                />
            )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    image: {
        width: 50,
        height: 50,
        borderRadius: 25,
    },
    container: {
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        backgroundColor: colors.surface,
        borderRadius: 8,
        // marginBottom: 80,
        overflow: 'hidden',
    },
    scrollContent: {
        paddingHorizontal: 15,
        paddingBottom: 16,
        paddingTop: 0,
    },
    title: {
        fontSize: 16,
        fontWeight: 'bold',
        color: colors.textPrimary,
    },
    secondaryText: {
        fontSize: 14,
        color: colors.textSecondary,
    },
    errorText: {
        marginTop: 8,
        fontSize: 12,
        color: '#ff7a7a',
    },
    submitButton: {
        marginTop: 16,
        marginBottom: 6,
    },
});