import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  ScrollView,
  Image,
  SafeAreaView,
} from 'react-native';
import BottleIcon from '../assets/images/bottle.svg';
import BreastIcon from '../assets/images/breast.svg';
import SleepNightIcon from '../assets/images/sleep_night.svg';
import SleepDayIcon from '../assets/images/sleep_day.svg';
import PeeIcon from '../assets/images/Pee.svg';
import PoopIcon from '../assets/images/Poop.svg';
import MixedPoopPeeIcon from '../assets/images/Mixed Poop Pee.svg';
import { colors, darkColors } from '../theme/colors';
import { API_BASE, AI_CHAT } from '../api/config';
import { useAuth } from '../context/AuthContext';

interface Message {
  id: string;
  content: string;
  isUser: boolean;
  timestamp: Date;
  data?: any; // For structured data like products, cards, etc.
}

export default function ChatScreen() {
  const { token, userData, logout } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<number>>(new Set());
  const [diaperFormData, setDiaperFormData] = useState<{[key: string]: string}>({});
  const [selectedButtons, setSelectedButtons] = useState<{[key: string]: string}>({});
  const [showProductModal, setShowProductModal] = useState(false);
  const [currentProduct, setCurrentProduct] = useState<any>(null);
  const [selectedVariant, setSelectedVariant] = useState<{size?: string, color?: string}>({});
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [productCardImages, setProductCardImages] = useState<{[key: string]: number}>({});
  const [cart, setCart] = useState<any[]>([]);
  const [showCart, setShowCart] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  const addMessage = (content: string, isUser: boolean, data?: any) => {
    const newMessage: Message = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      content,
      isUser,
      timestamp: new Date(),
      data,
    };
    setMessages(prev => [...prev, newMessage]);
  };

  const sendMessage = async () => {
    if (!inputText.trim() || isLoading) return;

    const userMessage = inputText.trim();
    setInputText('');
    addMessage(userMessage, true);
    setIsLoading(true);

    // Check for theme switching commands
    const lowerMessage = userMessage.toLowerCase();
    if (lowerMessage.includes('switch to dark') || lowerMessage.includes('dark mode')) {
      switchTheme('dark');
      setIsLoading(false);
      return;
    }
    
    if (lowerMessage.includes('switch to light') || lowerMessage.includes('light mode')) {
      switchTheme('light');
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE}${AI_CHAT}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: userMessage,
          userId: userData?.id || userData?._id || 'temp-user',
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        addMessage(data.message || data.data?.message || 'Here\'s the information you requested.', false, data.data);
      } else {
        addMessage(data.message || 'Sorry, I couldn\'t process your request. Please try again.', false);
      }
    } catch (error) {
      console.error('Error sending message:', error);
      addMessage('Sorry, there was an error processing your request. Please try again.', false);
    } finally {
      setIsLoading(false);
    }
  };

  const renderMessage = ({ item }: { item: Message }) => {
    const isUser = item.isUser;
    
    // Special handling for village cards - render them completely outside message constraints
    if (item.data && item.data.type === 'show_village_cards') {
      return (
        <View style={styles.fullWidthContainer}>
          <View style={[styles.messageContainer, styles.botMessage]}>
            <View style={[
              styles.messageBubble, 
              styles.botBubble, { 
                backgroundColor: themeColors.surface, 
                borderColor: themeColors.border 
              }
            ]}>
              <Text style={[
                styles.messageText, 
                { color: themeColors.text }
              ]}>
                {item.content}
              </Text>
            </View>
          </View>
          {renderStructuredData(item.data)}
        </View>
      );
    }
    
    return (
      <View style={[styles.messageContainer, isUser ? styles.userMessage : styles.botMessage]}>
        <View style={[
          styles.messageBubble, 
          isUser ? [styles.userBubble, { backgroundColor: '#3F0733' }] : [styles.botBubble, { 
            backgroundColor: themeColors.surface, 
            borderColor: themeColors.border 
          }]
        ]}>
          <Text style={[
            styles.messageText, 
            { color: isUser ? 'white' : themeColors.text }
          ]}>
            {item.content}
          </Text>
          {item.data && renderStructuredData(item.data)}
        </View>
      </View>
    );
  };

  const renderStructuredData = (data: any) => {
    // Handle product cards
    if (data.type === 'products' || data.type === 'multimodal_response') {
      if (data.content && data.content.products) {
        return (
          <View style={styles.productsContainer}>
            <View style={styles.productsSummary}>
              <Text style={styles.productsTitle}>📦 Product Catalog</Text>
              <Text style={styles.productsSubtitle}>
                Found {data.content.total || data.content.products.length} products
                {data.content.categories && data.content.categories.length > 0 
                  ? ` across ${data.content.categories.length} categories` 
                  : ''}
              </Text>
              {data.content.products.length > 1 && (
                <View style={styles.scrollIndicator}>
                  <Text style={styles.scrollIndicatorText}>
                    ← Swipe to see all {data.content.products.length} products →
                  </Text>
                </View>
              )}
            </View>
            
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={true}
              contentContainerStyle={styles.productsScrollContainer}
              style={styles.productsScrollView}
              pagingEnabled={false}
              decelerationRate="fast"
              snapToInterval={280} // Width of product card + margin
              snapToAlignment="start"
            >
              {data.content.products.map((product: any, index: number) => (
                <View key={index} style={styles.productCard}>
                  <View style={styles.productImageContainer}>
                    {product.images && product.images.length > 1 ? (
                      // Multiple images - show carousel
                      <View style={styles.carouselContainer}>
                        <Image 
                          source={{ uri: product.images[productCardImages[`${product.id}-${index}`] || 0] }} 
                          style={styles.productImage}
                          resizeMode="cover"
                        />
                        <View style={styles.carouselNav}>
                          {product.images.map((_: any, imgIndex: number) => (
                            <TouchableOpacity
                              key={imgIndex}
                              style={[
                                styles.carouselDot,
                                (productCardImages[`${product.id}-${index}`] || 0) === imgIndex && styles.activeCarouselDot
                              ]}
                              onPress={() => setProductCardImages(prev => ({
                                ...prev,
                                [`${product.id}-${index}`]: imgIndex
                              }))}
                            />
                          ))}
                        </View>
                        {product.images.length > 1 && (
                          <>
                            <TouchableOpacity
                              style={[styles.carouselArrow, styles.carouselArrowLeft]}
                              onPress={() => {
                                const currentIndex = productCardImages[`${product.id}-${index}`] || 0;
                                const prevIndex = currentIndex === 0 ? product.images.length - 1 : currentIndex - 1;
                                setProductCardImages(prev => ({
                                  ...prev,
                                  [`${product.id}-${index}`]: prevIndex
                                }));
                              }}
                            >
                              <Text style={styles.carouselArrowText}>‹</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[styles.carouselArrow, styles.carouselArrowRight]}
                              onPress={() => {
                                const currentIndex = productCardImages[`${product.id}-${index}`] || 0;
                                const nextIndex = currentIndex === product.images.length - 1 ? 0 : currentIndex + 1;
                                setProductCardImages(prev => ({
                                  ...prev,
                                  [`${product.id}-${index}`]: nextIndex
                                }));
                              }}
                            >
                              <Text style={styles.carouselArrowText}>›</Text>
                            </TouchableOpacity>
                          </>
                        )}
                      </View>
                    ) : product.image ? (
                      // Single image
                      <Image 
                        source={{ uri: product.image }} 
                        style={styles.productImage}
                        resizeMode="cover"
                      />
                    ) : (
                      // No image - show placeholder
                      <View style={styles.productImagePlaceholder}>
                        <Text style={styles.placeholderText}>🛍️</Text>
                        <Text style={styles.placeholderText}>Product Image</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.productInfo}>
                    {product.hasVariants && product.variants && (
                      <View style={styles.variantIndicator}>
                        <Text style={styles.variantText}>🎨 Multiple Options Available</Text>
                      </View>
                    )}
                    <Text style={styles.productCategory}>{product.category}</Text>
                    <Text style={styles.productTitle}>{product.title}</Text>
                    <Text style={styles.productPrice}>{product.price}</Text>
                    <Text style={styles.productDescription} numberOfLines={3}>
                      {product.description}
                    </Text>
                    <View style={styles.productActions}>
                      <TouchableOpacity 
                        style={[styles.productBtn, styles.primaryBtn]}
                        onPress={() => handleProductAction('view', product)}
                      >
                        <Text style={styles.primaryBtnText}>
                          {product.hasVariants && product.variants ? 'View Options' : 'View Details'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={[styles.productBtn, styles.secondaryBtn]}
                        onPress={() => handleProductAction('cart', product)}
                      >
                        <Text style={styles.secondaryBtnText}>Add to Cart</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        );
      }
    }

    // Handle detailed diaper log card
    if (data.type === 'show_detailed_diaper_log_card' && data.cardData) {
      return (
        <View style={styles.diaperCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{data.cardData.title}</Text>
          </View>
          <View style={styles.diaperForm}>
            {Object.entries(data.cardData.fields).map(([fieldName, fieldConfig]: [string, any]) => {
              // Check if field should be shown based on diaper type
              const selectedDiaperType = selectedButtons.diaperType;
              let shouldShow = true;
              
              if (fieldName === 'peeColor' && selectedDiaperType && !['Wet', 'Mixed'].includes(selectedDiaperType)) {
                shouldShow = false;
              }
              
              if (fieldName === 'poopColor' && selectedDiaperType && !['Dirty', 'Mixed'].includes(selectedDiaperType)) {
                shouldShow = false;
              }
              
              if (!shouldShow) return null;
              
              return (
                <View key={fieldName} style={styles.formField}>
                  <Text style={styles.fieldLabel}>
                    {fieldConfig.label}
                    {fieldConfig.required && <Text style={styles.required}> *</Text>}
                  </Text>
                  {fieldConfig.type === 'select' ? (
                    <View style={styles.buttonGroup}>
                      {fieldConfig.options.map((option: string, index: number) => (
                        <TouchableOpacity
                          key={index}
                          style={[
                            styles.selectionBtn,
                            fieldName === 'peeColor' || fieldName === 'poopColor' ? styles.colorBtn : null,
                            fieldName === 'peeColor' && option === 'Clear' ? styles.clearBtn : null,
                            fieldName === 'peeColor' && option === 'Orange' ? styles.orangeBtn : null,
                            fieldName === 'poopColor' && option === 'Yellow' ? styles.yellowBtn : null,
                            fieldName === 'poopColor' && option === 'Green' ? styles.greenBtn : null,
                            fieldName === 'poopColor' && option === 'Brown' ? styles.brownBtn : null,
                            selectedButtons[fieldName] === option ? styles.activeSelectionBtn : null,
                          ]}
                          onPress={() => selectButton(option, fieldName)}
                        >
                          <Text style={[
                            styles.selectionBtnText,
                            fieldName === 'peeColor' && option === 'Clear' ? { color: colors.text } : null,
                            selectedButtons[fieldName] === option ? styles.activeSelectionBtnText : null,
                          ]}>
                            {option}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : fieldConfig.type === 'text' ? (
                    <TextInput
                      style={styles.textArea}
                      placeholder={fieldConfig.placeholder || ''}
                      multiline
                      numberOfLines={3}
                      textAlignVertical="top"
                      value={diaperFormData[fieldName] || ''}
                      onChangeText={(text) => setDiaperFormData(prev => ({ ...prev, [fieldName]: text }))}
                    />
                  ) : null}
                </View>
              );
            })}
            <View style={styles.formActions}>
              {data.cardData.actions.map((action: any, index: number) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.actionBtn,
                    action.type === 'submit' ? styles.submitBtn : styles.cancelBtn
                  ]}
                  onPress={() => handleFormAction(action, data.cardData)}
                  disabled={isLoading}
                >
                  <Text style={[
                    action.type === 'submit' ? styles.submitBtnText : styles.cancelBtnText
                  ]}>
                    {action.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      );
    }

    // Handle activity list
    if (data.type === 'activity_list' && data.content && data.content.activities) {
      const activities = data.content.activities;
      const totalActivities = data.content.totalActivities || activities.length;
      const totalBabies = data.content.totalBabies || 1;
      
      // Group activities by type
      const activitiesByType: { [key: string]: any[] } = {};
      activities.forEach((activity: any) => {
        const type = activity.activityType || activity.type || 'unknown';
        if (!activitiesByType[type]) {
          activitiesByType[type] = [];
        }
        activitiesByType[type].push(activity);
      });
      
      return (
        <View style={styles.activitiesContainer}>
          <View style={styles.activitiesSummary}>
            <Text style={styles.activitiesTitle}>Baby Activities</Text>
            <Text style={styles.activitiesSubtitle}>
              Found {totalActivities} activities across {totalBabies} baby(ies)
            </Text>
          </View>
          
          {Object.keys(activitiesByType).map((activityType, typeIndex) => {
            const typeActivities = activitiesByType[activityType];
            const activityClass = getActivityTypeClass(activityType);
            
            return (
              <View key={typeIndex} style={styles.activityTypeSection}>
                <View style={[
                  styles.activityTypeHeader,
                  activityClass === 'feeding' && styles.feedingHeader,
                  activityClass === 'sleeping' && styles.sleepingHeader,
                  activityClass === 'diaper' && styles.diaperHeader,
                ]}>
                  {getActivityTypeIcon(activityType).endsWith('.svg') ? (
                    renderActivityTypeHeaderIcon(getActivityTypeIcon(activityType), styles.activityTypeIcon)
                  ) : (
                    <Image 
                      source={{ uri: `${API_BASE}/ailogic/assets/images/${getActivityTypeIcon(activityType)}` }}
                      style={styles.activityTypeIcon}
                      resizeMode="contain"
                    />
                  )}
                  <Text style={styles.activityTypeTitle}>
                    {activityType.charAt(0).toUpperCase() + activityType.slice(1)} Activities
                  </Text>
                  <TouchableOpacity 
                    style={styles.toggleBtn}
                    onPress={() => toggleActivitySection(typeIndex)}
                  >
                    <Text style={styles.toggleBtnText}>
                      {expandedSections.has(typeIndex) ? '▼' : '▶'}
                    </Text>
                  </TouchableOpacity>
                </View>
                
                <View style={[
                  styles.activitiesList, 
                  { display: expandedSections.has(typeIndex) ? 'flex' : 'none' }
                ]}>
                  {typeActivities.map((activity: any, activityIndex: number) => (
                    <View key={activityIndex} style={styles.activityItem}>
                      {getActivitySubTypeIcon(activity.activitySubType).endsWith('.svg') ? (
                        renderSvgIcon(getActivitySubTypeIcon(activity.activitySubType), styles.activityItemIcon)
                      ) : (
                        <Image 
                          source={{ uri: `${API_BASE}/ailogic/assets/images/${getActivitySubTypeIcon(activity.activitySubType)}` }}
                          style={styles.activityItemIcon}
                          resizeMode="contain"
                        />
                      )}
                      
                      <View style={styles.activityItemContent}>
                        <Text style={styles.activityTime}>
                          {formatActivityTime(activity.time || activity.timestamp || activity.createdAt)}
                        </Text>
                        <Text style={styles.activityType}>
                          {activity.activitySubType || 'Activity'}
                        </Text>
                        <Text style={styles.activityDetails}>
                          {formatActivityDetails(activity)}
                        </Text>
                      </View>
                      
                      <View style={styles.activityActions}>
                        <TouchableOpacity 
                          style={[styles.actionBtn, styles.editBtn]}
                          onPress={() => editActivity(activity)}
                        >
                          <Image 
                            source={{ uri: `${API_BASE}/ailogic/assets/images/pen.png` }}
                            style={styles.actionIcon}
                            resizeMode="contain"
                          />
                        </TouchableOpacity>
                        <TouchableOpacity 
                          style={[styles.actionBtn, styles.deleteBtn]}
                          onPress={() => deleteActivity(activity)}
                        >
                          <Text style={styles.deleteBtnText}>🗑️</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            );
          })}
        </View>
      );
    }

    // Handle village cards
    if (data.type === 'show_village_cards' && data.villageData) {
      const currentUser = data.villageData.currentUser || {};
      const babies = Array.isArray(data.villageData.babies) ? data.villageData.babies : [];
      
      return (
        <View style={styles.villageContainer}>
          <View style={styles.villageHeader}>
            <Text style={styles.villageTitle}>🏠 Your Village</Text>
          </View>
          
          {currentUser && (
            <View style={styles.villageMemberCard}>
              <View style={styles.memberCardHeader}>
                <Text style={styles.memberType}>👤 You</Text>
                <Text style={styles.memberName}>
                  {currentUser.firstName || currentUser.name || 'User'} {currentUser.lastName || ''}
                </Text>
              </View>
              
              {currentUser.picture ? (
                <View style={styles.memberImageContainer}>
                  <Image 
                    source={{ uri: currentUser.picture }} 
                    style={styles.memberImage}
                    resizeMode="cover"
                  />
                </View>
              ) : (
                <View style={styles.memberImageContainer}>
                  <View style={styles.memberImagePlaceholder}>
                    <Text style={styles.placeholderIcon}>👤</Text>
                  </View>
                </View>
              )}
              
              <View style={styles.memberDetails}>
                {currentUser.id && (
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>User ID:</Text>
                    <Text style={styles.detailValue}>{currentUser.id}</Text>
                  </View>
                )}
                {currentUser.email && (
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Email:</Text>
                    <Text style={styles.detailValue}>{currentUser.email}</Text>
                  </View>
                )}
                {currentUser.role && (
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Role:</Text>
                    <Text style={styles.detailValue}>{currentUser.role}</Text>
                  </View>
                )}
              </View>
            </View>
          )}
          
          {babies.map((baby: any, index: number) => {
            const babyName = baby.firstName || baby.name || 'Baby';
            const babyLastName = baby.lastName || '';
            const fullName = `${babyName} ${babyLastName}`.trim();
            
            // Calculate age if birthDate is available
            let ageText = '';
            if (baby.birthDate) {
              const birthDate = new Date(baby.birthDate);
              const ageInMonths = Math.floor((new Date().getTime() - birthDate.getTime()) / (1000 * 60 * 60 * 24 * 30.44));
              ageText = `${ageInMonths} months`;
            } else if (baby.age) {
              ageText = baby.age;
            }
            
            return (
              <View key={index} style={styles.villageMemberCard}>
                <View style={styles.memberCardHeader}>
                  <Text style={styles.memberType}>👶 Baby</Text>
                  <Text style={styles.memberName}>{fullName}</Text>
                </View>
                
                {baby.picture ? (
                  <View style={styles.memberImageContainer}>
                    <Image 
                      source={{ uri: baby.picture }} 
                      style={styles.memberImage}
                      resizeMode="cover"
                    />
                  </View>
                ) : (
                  <View style={styles.memberImageContainer}>
                    <View style={styles.memberImagePlaceholder}>
                      <Text style={styles.placeholderIcon}>👶</Text>
                    </View>
                  </View>
                )}
                
                <View style={styles.memberDetails}>
                  {ageText && (
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Age:</Text>
                      <Text style={styles.detailValue}>{ageText}</Text>
                    </View>
                  )}
                  {baby.gender && (
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Gender:</Text>
                      <Text style={styles.detailValue}>{baby.gender}</Text>
                    </View>
                  )}
                  {baby.birthDate && !ageText && (
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Birth Date:</Text>
                      <Text style={styles.detailValue}>
                        {new Date(baby.birthDate).toLocaleDateString()}
                      </Text>
                    </View>
                  )}
                  {baby.caregivers && baby.caregivers.length > 0 && (
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Caregivers:</Text>
                      <Text style={styles.detailValue}>
                        {baby.caregivers.map((c: any) => 
                          `${c.firstName || ''} ${c.lastName || ''} (${c.relationship || ''})`
                        ).join(', ')}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      );
    }

    return null;
  };

  const handleProductAction = (action: string, product: any) => {
    switch(action) {
      case 'view':
        setCurrentProduct(product);
        setSelectedVariant({});
        setSelectedImageIndex(0);
        setShowProductModal(true);
        break;
      case 'cart':
        addToCart(product);
        break;
    }
  };

  const selectButton = (value: string, fieldName: string) => {
    console.log(`Selected ${value} for ${fieldName}`);
    
    // Update selected button state
    setSelectedButtons(prev => ({
      ...prev,
      [fieldName]: value
    }));
    
    // Update form data
    setDiaperFormData(prev => ({
      ...prev,
      [fieldName]: value
    }));
    
    // If diaper type changed, update conditional fields
    if (fieldName === 'diaperType') {
      // Clear pee/poop color data if not applicable
      if (!['Wet', 'Mixed'].includes(value)) {
        setDiaperFormData(prev => {
          const newData = { ...prev };
          delete newData.peeColor;
          return newData;
        });
        setSelectedButtons(prev => {
          const newButtons = { ...prev };
          delete newButtons.peeColor;
          return newButtons;
        });
      }
      
      if (!['Dirty', 'Mixed'].includes(value)) {
        setDiaperFormData(prev => {
          const newData = { ...prev };
          delete newData.poopColor;
          return newData;
        });
        setSelectedButtons(prev => {
          const newButtons = { ...prev };
          delete newButtons.poopColor;
          return newButtons;
        });
      }
    }
  };

  const handleFormAction = async (action: any, cardData: any) => {
    if (action.type === 'submit') {
      // Validate required fields
      const requiredFields = ['diaperType', 'amount', 'consistency', 'diaperRash', 'blood', 'mucus'];
      const missingFields = requiredFields.filter(field => !diaperFormData[field]);
      
      if (missingFields.length > 0) {
        Alert.alert('Missing Fields', `Please fill in all required fields: ${missingFields.join(', ')}`);
        return;
      }
      
      try {
        setIsLoading(true);
        
        // Prepare the data for the village API
        const apiData: any = {
          activitySubType: mapDiaperTypeToSubType(diaperFormData.diaperType),
          time: new Date().toISOString(),
          inputCommand: 'voice',
          amount: diaperFormData.amount,
          consistency: diaperFormData.consistency,
          diaper_rush: diaperFormData.diaperRash === 'Yes',
          notes: diaperFormData.notes || ''
        };
        
        // Add pee data if applicable
        if (['Wet', 'Mixed'].includes(diaperFormData.diaperType) && diaperFormData.peeColor) {
          apiData.pee = {
            color: diaperFormData.peeColor
          };
        }
        
        // Add poop data if applicable
        if (['Dirty', 'Mixed'].includes(diaperFormData.diaperType) && diaperFormData.poopColor) {
          apiData.pop = {
            color: diaperFormData.poopColor,
            blood: diaperFormData.blood === 'Yes',
            mucus: diaperFormData.mucus === 'Yes'
          };
        }
        
        console.log('Sending to backend:', apiData);
        
        // Call the backend to log the detailed diaper activity
        const response = await fetch(`${API_BASE}/ailogic/ai/detailed-diaper-log`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            diaperData: apiData,
            originalIntent: cardData.originalIntent
          })
        });
        
        const result = await response.json();
        
        if (result.success) {
          addMessage(`Perfect! I've logged the detailed diaper change for your baby. ${result.message}`, false);
        } else {
          addMessage(`Sorry, I couldn't log the diaper change: ${result.message}`, false);
        }
        
        // Clear form data and remove card
        setDiaperFormData({});
        setSelectedButtons({});
        setMessages(prev => prev.map(msg => 
          msg.data?.type === 'show_detailed_diaper_log_card' 
            ? { ...msg, data: null }
            : msg
        ));
        
      } catch (error) {
        console.error('Error submitting diaper log:', error);
        addMessage('Sorry, there was an error processing your diaper log. Please try again.', false);
      } finally {
        setIsLoading(false);
      }
    } else if (action.type === 'cancel') {
      // Clear form data and remove card
      setDiaperFormData({});
      setSelectedButtons({});
      setMessages(prev => prev.map(msg => 
        msg.data?.type === 'show_detailed_diaper_log_card' 
          ? { ...msg, data: null }
          : msg
      ));
    }
  };
  
  const mapDiaperTypeToSubType = (diaperType: string) => {
    switch (diaperType) {
      case 'Wet': return 'diaperPee';
      case 'Dirty': return 'diaperPoop';
      case 'Mixed': return 'diaperMixed';
      default: return 'diaperMixed';
    }
  };

  // Product Detail Modal Helper Functions
  const selectVariantOption = (type: 'size' | 'color', value: string) => {
    setSelectedVariant(prev => ({
      ...prev,
      [type]: value
    }));
    
    // Reset image index when variant changes
    setSelectedImageIndex(0);
  };

  const findVariantBySelection = (size?: string, color?: string) => {
    if (!currentProduct?.variants) return null;
    
    // Look for exact match
    const variantKey = `${size}-${color}`;
    if (currentProduct.variants[variantKey]) {
      return currentProduct.variants[variantKey];
    }

    // Fallback: look for partial matches
    for (const [key, variant] of Object.entries(currentProduct.variants)) {
      if (key.includes(size || '') && key.includes(color || '')) {
        return variant;
      }
    }

    return null;
  };

  const getCurrentVariant = () => {
    if (!currentProduct?.hasVariants) return null;
    return findVariantBySelection(selectedVariant.size, selectedVariant.color);
  };

  const getCurrentPrice = () => {
    const variant = getCurrentVariant();
    return variant?.price || currentProduct?.price || 'Price not available';
  };

  const getProductImages = () => {
    // If product has variants and a variant is selected, show variant image
    const variant = getCurrentVariant();
    if (variant?.image) return [variant.image];
    
    // Otherwise show all product images
    if (currentProduct?.images && currentProduct.images.length > 0) {
      return currentProduct.images;
    }
    
    // Fallback to single image
    return currentProduct?.image ? [currentProduct.image] : [];
  };

  const getCurrentImage = () => {
    const images = getProductImages();
    return images[selectedImageIndex] || images[0] || currentProduct?.image;
  };

  // Cart Functions
  const addToCart = (product: any) => {
    console.log('Adding to cart:', product);
    
    // Check if product already exists in cart
    const existingIndex = cart.findIndex(item => 
      item.id === product.id && 
      item.selectedSize === product.selectedSize && 
      item.selectedColor === product.selectedColor
    );
    
    if (existingIndex !== -1) {
      // Update quantity if it's the same product with same variants
      setCart(prev => prev.map((item, index) => 
        index === existingIndex 
          ? { ...item, quantity: (item.quantity || 1) + 1 }
          : item
      ));
      console.log('Updated quantity for existing item');
    } else {
      // Add new item to cart
      const cartItem = {
        id: product.id,
        title: product.title,
        price: product.price,
        image: product.image || product.images?.[0],
        selectedSize: product.selectedSize,
        selectedColor: product.selectedColor,
        quantity: 1
      };
      setCart(prev => [...prev, cartItem]);
      console.log('Added new item to cart');
    }
    
    // Show confirmation
    Alert.alert('Added to Cart', `${product.title} added to cart!`);
  };

  const removeFromCart = (index: number) => {
    setCart(prev => prev.filter((_, i) => i !== index));
  };

  const getCartTotal = () => {
    return cart.reduce((total, item) => total + parseFloat(item.price || 0), 0);
  };

  const getCartCount = () => {
    return cart.reduce((count, item) => count + (item.quantity || 1), 0);
  };

  // Theme switching function
  const switchTheme = (mode: 'dark' | 'light') => {
    setIsDarkMode(mode === 'dark');
    const themeMessage = mode === 'dark' 
      ? 'Switched to dark mode! 🌙' 
      : 'Switched to light mode! ☀️';
    addMessage(themeMessage, false);
  };

  // Get current theme colors
  const themeColors = isDarkMode ? darkColors : colors;

  // Helper functions for activities
  const getActivityTypeClass = (activityType: string) => {
    if (activityType.startsWith('feeding')) {
      return 'feeding';
    } else if (activityType.startsWith('sleeping')) {
      return 'sleeping';
    } else if (activityType.startsWith('diaper')) {
      return 'diaper';
    } else {
      return 'feeding'; // default
    }
  };

  const getActivityTypeIcon = (activityType: string) => {
    const icons: { [key: string]: string } = {
      'feeding': 'bottle.svg',
      'sleeping': 'sleep_day.svg',
      'diaper': 'Mixed Poop Pee.svg',
      'unknown': 'bottle.svg'
    };
    return icons[activityType] || icons['unknown'];
  };

  const getActivitySubTypeIcon = (activitySubType: string) => {
    const icons: { [key: string]: string } = {
      'feedingBottle': 'bottle.svg',
      'feedingBreast': 'breast.svg',
      'feedingSolid': 'solids.png',
      'sleepingDay': 'sleep_day.svg',
      'sleepingNight': 'sleep_night.svg',
      'diaperMixed': 'Mixed Poop Pee.svg',
      'diaperPee': 'Pee.svg',
      'diaperPoop': 'Poop.svg',
      'unknown': 'bottle.svg'
    };
    return icons[activitySubType] || icons['unknown'];
  };

  const renderSvgIcon = (iconName: string, style: any) => {
    const iconColor = themeColors.primary || '#3F0733';
    
    switch (iconName) {
      case 'bottle.svg':
        const bottleIconStyle = {
          ...style,
          width: style.width * 0.49,
          height: style.height * 0.49,
        };
        return <BottleIcon style={bottleIconStyle} fill={iconColor} />;
      case 'breast.svg':
        return <BreastIcon style={style} fill={iconColor} />;
      case 'sleep_night.svg':
        return <SleepNightIcon style={style} fill={iconColor} />;
      case 'sleep_day.svg':
        return <SleepDayIcon style={style} fill="#3F0733" stroke="#3F0733" />;
      case 'Pee.svg':
        return <PeeIcon style={style} fill="#3F0733" stroke="#3F0733" />;
      case 'Poop.svg':
        return <PoopIcon style={style} fill="#3F0733" stroke="#3F0733" />;
      case 'Mixed Poop Pee.svg':
        const mixedIconStyle = {
          ...style,
          width: style.width * 1.25,
          height: style.height * 1.25,
        };
        return <MixedPoopPeeIcon style={mixedIconStyle} fill="#3F0733" stroke="#3F0733" />;
      default:
        const defaultBottleStyle = {
          ...style,
          width: style.width * 0.49,
          height: style.height * 0.49,
        };
        return <BottleIcon style={defaultBottleStyle} fill={iconColor} />;
    }
  };

  const renderActivityTypeHeaderIcon = (iconName: string, style: any) => {
    const iconColor = themeColors.primary || '#3F0733';
    
    switch (iconName) {
      case 'bottle.svg':
        return <BottleIcon style={style} fill={iconColor} />;
      case 'breast.svg':
        return <BreastIcon style={style} fill={iconColor} />;
      case 'sleep_night.svg':
        return <SleepNightIcon style={style} fill={iconColor} />;
      case 'sleep_day.svg':
        return <SleepDayIcon style={style} fill="#3F0733" stroke="#3F0733" />;
      case 'Pee.svg':
        return <PeeIcon style={style} fill="#3F0733" stroke="#3F0733" />;
      case 'Poop.svg':
        return <PoopIcon style={style} fill="#3F0733" stroke="#3F0733" />;
      case 'Mixed Poop Pee.svg':
        return <MixedPoopPeeIcon style={style} fill="#3F0733" stroke="#3F0733" />;
      default:
        return <BottleIcon style={style} fill={iconColor} />;
    }
  };

  const formatActivityTime = (timestamp: string) => {
    if (!timestamp) return 'Unknown time';
    try {
      const date = new Date(timestamp);
      if (!isNaN(date.getTime())) {
        return date.toLocaleString();
      }
    } catch (e) {
      console.log('Error parsing timestamp:', e);
    }
    return 'Unknown time';
  };

  const formatActivityDetails = (activity: any) => {
    let details = '';
    
    if (activity.activityProperties && Object.keys(activity.activityProperties).length > 0) {
      const properties = Object.entries(activity.activityProperties)
        .map(([key, value]) => {
          if (key === 'duration' && (!value || value === '0' || value === 0)) {
            return '';
          }
          return `${key}: ${value}`;
        })
        .filter(item => item !== '')
        .join(', ');
      
      if (properties) {
        details += properties;
      }
    }
    
    if (activity.caregiverName) {
      if (details) details += '\n';
      details += `By: ${activity.caregiverName}`;
    }
    
    if (activity.babyName) {
      if (details) details += '\n';
      details += `Baby: ${activity.babyName}`;
    }
    
    return details || 'No additional details';
  };

  const toggleActivitySection = (typeIndex: number) => {
    setExpandedSections(prev => {
      const newSet = new Set(prev);
      if (newSet.has(typeIndex)) {
        newSet.delete(typeIndex);
      } else {
        newSet.add(typeIndex);
      }
      return newSet;
    });
  };

  const editActivity = (activity: any) => {
    Alert.alert('Edit Activity', `Edit functionality for ${activity.activitySubType} activity will be implemented here.`);
  };

  const deleteActivity = (activity: any) => {
    Alert.alert(
      'Delete Activity', 
      `Are you sure you want to delete this ${activity.activitySubType} activity?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => {
          Alert.alert('Delete', `Delete functionality for ${activity.activitySubType} activity will be implemented here.`);
        }}
      ]
    );
  };

  const renderLoadingIndicator = () => {
    if (!isLoading) return null;
    
    return (
      <View style={[styles.loadingContainer, { backgroundColor: themeColors.background }]}>
        <ActivityIndicator size="small" color="#3F0733" />
        <Text style={[styles.loadingText, { color: themeColors.text }]}>Emma is thinking...</Text>
      </View>
    );
  };

  useEffect(() => {
    addMessage('Hello! I\'m Emma , your AI assistant. How can I help you today?', false);
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: themeColors.background }]}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <SafeAreaView style={[styles.safeArea, { backgroundColor: themeColors.background }]}>
          <View style={[styles.header, { backgroundColor: '#3F0733' }]}>
            <View style={styles.headerLeft}>
              <Image source={require('../assets/images/logo.png')} style={styles.headerLogo} />
              <Text style={styles.headerTitle}>Emulait AI</Text>
            </View>
            <View style={styles.headerRight}>
              <TouchableOpacity 
                style={styles.cartButton}
                onPress={() => setShowCart(true)}
              >
                <Image 
                  source={require('../../assets/cart.png')} 
                  style={styles.cartButtonImage}
                />
                {getCartCount() > 0 && (
                  <View style={styles.cartCount}>
                    <Text style={styles.cartCountText}>{getCartCount()}</Text>
                  </View>
                )}
              </TouchableOpacity>
              <TouchableOpacity onPress={logout} style={styles.logoutButton}>
                <Text style={styles.logoutText}>Logout</Text>
              </TouchableOpacity>
            </View>
          </View>
          <FlatList
            ref={flatListRef}
            data={messages}
            renderItem={renderMessage}
            keyExtractor={item => item.id}
            style={[styles.messagesList, { backgroundColor: themeColors.background }]}
            contentContainerStyle={styles.messagesContent}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
            onLayout={() => flatListRef.current?.scrollToEnd({ animated: true })}
          />
          {renderLoadingIndicator()}
          <View style={[styles.inputContainer, { backgroundColor: themeColors.surface, borderTopColor: themeColors.border }]}>
            <TextInput
              style={[styles.textInput, { 
                backgroundColor: themeColors.surface, 
                color: themeColors.text,
                borderColor: themeColors.border 
              }]}
              value={inputText}
              onChangeText={setInputText}
              placeholder="Type your message..."
              placeholderTextColor={themeColors.textMuted}
              multiline
              maxLength={500}
              editable={!isLoading}
            />
            <TouchableOpacity
              style={[styles.sendButton, (!inputText.trim() || isLoading) && styles.sendButtonDisabled]}
              onPress={sendMessage}
              disabled={!inputText.trim() || isLoading}
            >
              <Text style={styles.sendButtonText}>Send</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </KeyboardAvoidingView>
      
      {/* Product Detail Modal */}
      {showProductModal && currentProduct && (
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { backgroundColor: themeColors.surface }]}>
            <View style={[styles.modalHeader, { borderBottomColor: themeColors.border }]}>
              <Text style={[styles.modalTitle, { color: themeColors.text }]}>{currentProduct.title}</Text>
              <TouchableOpacity 
                style={styles.modalCloseButton}
                onPress={() => setShowProductModal(false)}
              >
                <Text style={[styles.modalCloseText, { color: themeColors.textMuted }]}>×</Text>
              </TouchableOpacity>
            </View>
            
            <ScrollView style={[styles.modalContent, { backgroundColor: themeColors.surface }]}>
              {/* Main Product Image with Navigation */}
              <View style={styles.modalImageContainer}>
                <Image 
                  source={{ uri: getCurrentImage() }} 
                  style={styles.productMainImage}
                  resizeMode="contain"
                />
                
                {/* Navigation Arrows */}
                {getProductImages().length > 1 && (
                  <>
                    <TouchableOpacity
                      style={[styles.modalArrow, styles.modalArrowLeft]}
                      onPress={() => {
                        const newIndex = selectedImageIndex === 0 
                          ? getProductImages().length - 1 
                          : selectedImageIndex - 1;
                        setSelectedImageIndex(newIndex);
                      }}
                    >
                      <Text style={styles.modalArrowText}>‹</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.modalArrow, styles.modalArrowRight]}
                      onPress={() => {
                        const newIndex = selectedImageIndex === getProductImages().length - 1 
                          ? 0 
                          : selectedImageIndex + 1;
                        setSelectedImageIndex(newIndex);
                      }}
                    >
                      <Text style={styles.modalArrowText}>›</Text>
                    </TouchableOpacity>
                    
                    {/* Image Counter */}
                    <View style={styles.imageCounter}>
                      <Text style={styles.imageCounterText}>
                        {selectedImageIndex + 1} / {getProductImages().length}
                      </Text>
                    </View>
                  </>
                )}
              </View>
              
              {/* Image Thumbnails */}
              {getProductImages().length > 1 && (
                <View style={styles.thumbnailsContainer}>
                  <Text style={[styles.thumbnailsTitle, { color: themeColors.text }]}>All Images ({getProductImages().length})</Text>
                  <ScrollView 
                    horizontal 
                    style={styles.imageThumbnails}
                    showsHorizontalScrollIndicator={false}
                  >
                    {getProductImages().map((image: string, index: number) => (
                      <TouchableOpacity
                        key={index}
                        style={[
                          styles.imageThumbnail,
                          selectedImageIndex === index && styles.activeThumbnail
                        ]}
                        onPress={() => setSelectedImageIndex(index)}
                      >
                        <Image 
                          source={{ uri: image }} 
                          style={styles.thumbnailImage}
                          resizeMode="cover"
                        />
                        {selectedImageIndex === index && (
                          <View style={styles.activeThumbnailOverlay}>
                            <Text style={styles.activeThumbnailText}>✓</Text>
                          </View>
                        )}
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
              
              {/* Product Info */}
              <View style={styles.modalProductInfo}>
                <Text style={[styles.modalProductTitle, { color: themeColors.text }]}>{currentProduct.title}</Text>
                <Text style={styles.modalProductPrice}>{getCurrentPrice()}</Text>
                <Text style={[styles.modalProductDescription, { color: themeColors.textMuted }]}>
                  {currentProduct.description || 'No description available'}
                </Text>
              </View>
              
              {/* Variant Selection */}
              {currentProduct.hasVariants && currentProduct.variants && (
                <View style={[styles.variantSection, { borderTopColor: themeColors.border }]}>
                  <Text style={[styles.variantSectionTitle, { color: themeColors.text }]}>Select Options</Text>
                  
                  {/* Size Options */}
                  {currentProduct.availableSizes && currentProduct.availableSizes.length > 0 && (
                    <View style={styles.variantGroup}>
                      <Text style={[styles.variantLabel, { color: themeColors.textMuted }]}>Size:</Text>
                      <View style={styles.variantOptions}>
                        {currentProduct.availableSizes.map((size: string) => (
                          <TouchableOpacity
                            key={size}
                            style={[
                              styles.variantOption,
                              { backgroundColor: themeColors.lightGray, borderColor: themeColors.border },
                              selectedVariant.size === size && styles.selectedVariantOption
                            ]}
                            onPress={() => selectVariantOption('size', size)}
                          >
                            <Text style={[
                              styles.variantOptionText,
                              { color: themeColors.text },
                              selectedVariant.size === size && styles.selectedVariantOptionText
                            ]}>
                              {size}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  )}
                  
                  {/* Color Options */}
                  {currentProduct.availableColors && currentProduct.availableColors.length > 0 && (
                    <View style={styles.variantGroup}>
                      <Text style={[styles.variantLabel, { color: themeColors.textMuted }]}>Color:</Text>
                      <View style={styles.variantOptions}>
                        {currentProduct.availableColors.map((color: string) => (
                          <TouchableOpacity
                            key={color}
                            style={[
                              styles.variantOption,
                              { backgroundColor: themeColors.lightGray, borderColor: themeColors.border },
                              selectedVariant.color === color && styles.selectedVariantOption
                            ]}
                            onPress={() => selectVariantOption('color', color)}
                          >
                            <Text style={[
                              styles.variantOptionText,
                              { color: themeColors.text },
                              selectedVariant.color === color && styles.selectedVariantOptionText
                            ]}>
                              {color}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  )}
                  
                  {/* Selected Variant Info */}
                  {selectedVariant.size && selectedVariant.color && (
                    <View style={[styles.selectedVariantInfo, { backgroundColor: themeColors.lightGray }]}>
                      <Text style={[styles.selectedVariantTitle, { color: themeColors.text }]}>Selected Variant</Text>
                      <View style={styles.variantDetail}>
                        <Text style={[styles.variantDetailLabel, { color: themeColors.textMuted }]}>Size:</Text>
                        <Text style={styles.variantDetailValue}>{selectedVariant.size}</Text>
                      </View>
                      <View style={styles.variantDetail}>
                        <Text style={[styles.variantDetailLabel, { color: themeColors.textMuted }]}>Color:</Text>
                        <Text style={styles.variantDetailValue}>{selectedVariant.color}</Text>
                      </View>
                      <View style={styles.variantDetail}>
                        <Text style={[styles.variantDetailLabel, { color: themeColors.textMuted }]}>Price:</Text>
                        <Text style={styles.variantDetailValue}>{getCurrentPrice()}</Text>
                      </View>
                      <View style={styles.variantDetail}>
                        <Text style={[styles.variantDetailLabel, { color: themeColors.textMuted }]}>Availability:</Text>
                        <Text style={styles.variantDetailValue}>
                          {getCurrentVariant()?.available ? 'In Stock' : 'Out of Stock'}
                        </Text>
                      </View>
                    </View>
                  )}
                </View>
              )}
              
              {/* Product Specifications */}
              <View style={[styles.productSpecs, { borderTopColor: themeColors.border }]}>
                <Text style={[styles.specsTitle, { color: themeColors.text }]}>Product Specifications</Text>
                <View style={styles.specItem}>
                  <Text style={[styles.specLabel, { color: themeColors.textMuted }]}>Product ID:</Text>
                  <Text style={styles.specValue}>{currentProduct.id || 'N/A'}</Text>
                </View>
                <View style={styles.specItem}>
                  <Text style={[styles.specLabel, { color: themeColors.textMuted }]}>Category:</Text>
                  <Text style={styles.specValue}>{currentProduct.category || 'N/A'}</Text>
                </View>
                <View style={styles.specItem}>
                  <Text style={[styles.specLabel, { color: themeColors.textMuted }]}>Product Type:</Text>
                  <Text style={styles.specValue}>{currentProduct.productType || 'N/A'}</Text>
                </View>
                <View style={styles.specItem}>
                  <Text style={[styles.specLabel, { color: themeColors.textMuted }]}>Availability:</Text>
                  <Text style={styles.specValue}>
                    {currentProduct.available ? 'In Stock' : 'Out of Stock'}
                  </Text>
                </View>
                <View style={styles.specItem}>
                  <Text style={[styles.specLabel, { color: themeColors.textMuted }]}>Images:</Text>
                  <Text style={styles.specValue}>
                    {currentProduct.images ? `${currentProduct.images.length} available` : '1 available'}
                  </Text>
                </View>
                <View style={styles.specItem}>
                  <Text style={[styles.specLabel, { color: themeColors.textMuted }]}>Has Variants:</Text>
                  <Text style={styles.specValue}>{currentProduct.hasVariants ? 'Yes' : 'No'}</Text>
                </View>
              </View>
            </ScrollView>
            
            {/* Modal Actions */}
            <View style={[styles.modalActions, { borderTopColor: themeColors.border }]}>
              <TouchableOpacity
                style={styles.addToCartButton}
                onPress={() => {
                  // Create product with selected variants
                  const productToAdd = {
                    ...currentProduct,
                    selectedSize: selectedVariant.size,
                    selectedColor: selectedVariant.color
                  };
                  addToCart(productToAdd);
                  setShowProductModal(false);
                }}
              >
                <Text style={styles.addToCartButtonText}>Add to Cart</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.closeModalButton, { backgroundColor: themeColors.lightGray }]}
                onPress={() => setShowProductModal(false)}
              >
                <Text style={[styles.closeModalButtonText, { color: themeColors.text }]}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
      
      {/* Shopping Cart Modal */}
      {showCart && (
        <View style={styles.modalOverlay}>
          <View style={[styles.cartModalContainer, { backgroundColor: themeColors.surface }]}>
            <View style={[styles.cartModalHeader, { borderBottomColor: themeColors.border }]}>
              <Text style={[styles.cartModalTitle, { color: themeColors.text }]}>Shopping Cart</Text>
              <TouchableOpacity 
                style={styles.modalCloseButton}
                onPress={() => setShowCart(false)}
              >
                <Text style={[styles.modalCloseText, { color: themeColors.textMuted }]}>×</Text>
              </TouchableOpacity>
            </View>
            
            <ScrollView style={[styles.cartModalContent, { backgroundColor: themeColors.surface }]}>
              {cart.length === 0 ? (
                <View style={styles.emptyCart}>
                  <Text style={[styles.emptyCartText, { color: themeColors.text }]}>Your cart is empty</Text>
                  <Text style={[styles.emptyCartSubtext, { color: themeColors.textMuted }]}>Add some products to get started!</Text>
                </View>
              ) : (
                <>
                  {cart.map((item, index) => (
                    <View key={index} style={[styles.cartItem, { backgroundColor: themeColors.lightGray }]}>
                      <Image 
                        source={{ uri: item.image }} 
                        style={styles.cartItemImage}
                        resizeMode="cover"
                      />
                      <View style={styles.cartItemDetails}>
                        <Text style={[styles.cartItemTitle, { color: themeColors.text }]}>{item.title}</Text>
                        <Text style={styles.cartItemPrice}>${item.price}</Text>
                        {item.selectedSize && (
                          <Text style={[styles.cartItemVariant, { color: themeColors.textMuted }]}>Size: {item.selectedSize}</Text>
                        )}
                        {item.selectedColor && (
                          <Text style={[styles.cartItemVariant, { color: themeColors.textMuted }]}>Color: {item.selectedColor}</Text>
                        )}
                        <Text style={[styles.cartItemQuantity, { color: themeColors.textMuted }]}>Qty: {item.quantity || 1}</Text>
                      </View>
                      <TouchableOpacity
                        style={styles.cartItemRemove}
                        onPress={() => removeFromCart(index)}
                      >
                        <Text style={styles.cartItemRemoveText}>×</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </>
              )}
            </ScrollView>
            
            {cart.length > 0 && (
              <View style={[styles.cartModalFooter, { borderTopColor: themeColors.border }]}>
                <View style={styles.cartTotal}>
                  <Text style={[styles.cartTotalLabel, { color: themeColors.text }]}>Total:</Text>
                  <Text style={styles.cartTotalAmount}>${getCartTotal().toFixed(2)}</Text>
                </View>
                <TouchableOpacity
                  style={styles.checkoutButton}
                  onPress={() => {
                    setShowCart(false);
                    setShowCheckout(true);
                  }}
                >
                  <Text style={styles.checkoutButtonText}>Checkout</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      )}
      
      {/* Checkout Modal */}
      {showCheckout && (
        <View style={styles.modalOverlay}>
          <View style={[styles.checkoutModalContainer, { backgroundColor: themeColors.surface }]}>
            <View style={[styles.checkoutModalHeader, { borderBottomColor: themeColors.border }]}>
              <Text style={[styles.checkoutModalTitle, { color: themeColors.text }]}>Checkout</Text>
              <TouchableOpacity 
                style={styles.modalCloseButton}
                onPress={() => setShowCheckout(false)}
              >
                <Text style={[styles.modalCloseText, { color: themeColors.textMuted }]}>×</Text>
              </TouchableOpacity>
            </View>
            
            <ScrollView style={[styles.checkoutModalContent, { backgroundColor: themeColors.surface }]}>
              <View style={styles.checkoutOrderSummary}>
                <Text style={[styles.checkoutSectionTitle, { color: themeColors.text }]}>Order Summary</Text>
                {cart.map((item, index) => (
                  <View key={index} style={[styles.checkoutOrderItem, { backgroundColor: themeColors.lightGray }]}>
                    <Image 
                      source={{ uri: item.image }} 
                      style={styles.checkoutOrderItemImage}
                      resizeMode="cover"
                    />
                    <View style={styles.checkoutOrderItemDetails}>
                      <Text style={[styles.checkoutOrderItemTitle, { color: themeColors.text }]}>{item.title}</Text>
                      <Text style={styles.checkoutOrderItemPrice}>${item.price}</Text>
                      {item.selectedSize && (
                        <Text style={[styles.checkoutOrderItemVariant, { color: themeColors.textMuted }]}>Size: {item.selectedSize}</Text>
                      )}
                      {item.selectedColor && (
                        <Text style={[styles.checkoutOrderItemVariant, { color: themeColors.textMuted }]}>Color: {item.selectedColor}</Text>
                      )}
                      <Text style={[styles.checkoutOrderItemQuantity, { color: themeColors.textMuted }]}>Qty: {item.quantity || 1}</Text>
                    </View>
                  </View>
                ))}
                
                <View style={[styles.checkoutTotals, { borderTopColor: themeColors.border }]}>
                  <View style={styles.checkoutTotalRow}>
                    <Text style={[styles.checkoutTotalLabel, { color: themeColors.text }]}>Subtotal:</Text>
                    <Text style={styles.checkoutTotalValue}>${getCartTotal().toFixed(2)}</Text>
                  </View>
                  <View style={styles.checkoutTotalRow}>
                    <Text style={[styles.checkoutTotalLabel, { color: themeColors.text }]}>Shipping:</Text>
                    <Text style={styles.checkoutTotalValue}>$5.99</Text>
                  </View>
                  <View style={styles.checkoutTotalRow}>
                    <Text style={[styles.checkoutTotalLabel, { color: themeColors.text }]}>Total:</Text>
                    <Text style={styles.checkoutTotalValue}>
                      ${(getCartTotal() + 5.99).toFixed(2)}
                    </Text>
                  </View>
                </View>
              </View>
            </ScrollView>
            
            <View style={[styles.checkoutModalFooter, { borderTopColor: themeColors.border }]}>
              <TouchableOpacity
                style={styles.completeOrderButton}
                onPress={() => {
                  Alert.alert(
                    'Order Complete!', 
                    'Thank you for your order. You will receive a confirmation email shortly.',
                    [
                      {
                        text: 'OK',
                        onPress: () => {
                          setCart([]);
                          setShowCheckout(false);
                        }
                      }
                    ]
                  );
                }}
              >
                <Text style={styles.completeOrderButtonText}>Complete Order</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: 'white',
    marginLeft: 10,
  },
  headerLogo: {
    width: 30,
    height: 30,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cartButton: {
    position: 'relative',
    marginRight: 15,
  },
  cartButtonImage: {
    width: 24,
    height: 24,
  },
  cartCount: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: colors.red,
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'white',
  },
  cartCountText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  logoutButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 6,
  },
  logoutText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
  },
  messagesList: {
    flex: 1,
  },
  messagesContent: {
    paddingHorizontal: 8, // Reduced from 16
    paddingVertical: 12,
  },
  fullWidthContainer: {
    width: '100%',
    alignSelf: 'stretch',
  },
  messageContainer: {
    marginBottom: 16,
    maxWidth: '80%',
  },
  userMessage: {
    alignSelf: 'flex-end',
  },
  botMessage: {
    alignSelf: 'flex-start',
    maxWidth: '98%', // Use almost full width for bot messages
  },
  messageBubble: {
    paddingHorizontal: 12, // Reduced from 16
    paddingVertical: 12,
    borderRadius: 18,
    marginBottom: 4,
  },
  userBubble: {
    backgroundColor: '#3F0733',
  },
  botBubble: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: colors.border,
    width: '100%', // Use full width for bot bubbles
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
  },
  userText: {
    color: 'white',
  },
  botText: {
    color: colors.text,
  },
  timestamp: {
    fontSize: 12,
    color: colors.textMuted,
    alignSelf: 'flex-end',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  loadingText: {
    marginLeft: 8,
    fontSize: 14,
    color: colors.textMuted,
  },
  inputContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginRight: 8,
    fontSize: 16,
    maxHeight: 100,
  },
  sendButton: {
    backgroundColor: '#3F0733',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  sendButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  productsContainer: {
    marginTop: 12,
    maxHeight: 450, // Increased to show complete cards
  },
  productsSummary: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.lightGray,
    borderRadius: 8,
    marginBottom: 12,
  },
  productsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  productsSubtitle: {
    fontSize: 14,
    color: colors.textMuted,
  },
  scrollIndicator: {
    backgroundColor: colors.lightGray,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignSelf: 'center',
    marginTop: 10,
  },
  scrollIndicatorText: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
  },
  productsScrollContainer: {
    paddingHorizontal: 16,
  },
  productsScrollView: {
    maxHeight: 350, // Increased to show complete cards
  },
  debugText: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 12,
  },
  productCard: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    width: 250,
    marginRight: 12,
    overflow: 'hidden',
    maxHeight: 320, // Increased to show complete cards with buttons
  },
  productImageContainer: {
    height: 120, // Reduced from 150
    backgroundColor: colors.lightGray,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  productImagePlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    height: '100%',
  },
  placeholderText: {
    fontSize: 40,
    color: colors.textMuted,
  },
  productInfo: {
    paddingHorizontal: 8, // Reduced from 12
    paddingBottom: 8, // Reduced from 12
  },
  variantIndicator: {
    backgroundColor: '#3F0733',
    borderRadius: 5,
    paddingVertical: 4,
    paddingHorizontal: 8,
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  variantText: {
    fontSize: 12,
    color: 'white',
    fontWeight: '600',
  },
  productCategory: {
    fontSize: 14,
    color: colors.textMuted,
    marginBottom: 4,
  },
  productTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  productPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#3F0733',
    marginBottom: 4,
  },
  productDescription: {
    fontSize: 14,
    color: colors.textMuted,
    lineHeight: 20,
    marginBottom: 12,
  },
  productActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  productBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    backgroundColor: '#3F0733',
  },
  primaryBtnText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  secondaryBtn: {
    backgroundColor: colors.lightGray,
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryBtnText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  diaperCard: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 16,
    marginTop: 12,
  },
  cardHeader: {
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
  },
  diaperForm: {
    gap: 12,
  },
  formField: {
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 14,
    color: colors.text,
    marginBottom: 4,
  },
  required: {
    color: 'red',
  },
  buttonGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectionBtn: {
    backgroundColor: colors.lightGray,
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectionBtnText: {
    fontSize: 14,
    color: colors.text,
  },
  colorBtn: {
    borderColor: colors.border,
  },
  clearBtn: {
    borderColor: colors.primary,
  },
  orangeBtn: {
    borderColor: colors.orange,
  },
  yellowBtn: {
    borderColor: colors.yellow,
  },
  greenBtn: {
    borderColor: colors.green,
  },
  brownBtn: {
    borderColor: colors.brown,
  },
  activeSelectionBtn: {
    backgroundColor: '#3F0733',
    borderColor: '#3F0733',
  },
  activeSelectionBtnText: {
    color: 'white',
    fontWeight: '600',
  },
  textArea: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: colors.text,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  formActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 12,
  },
  actionBtn: {
    padding: 8,
    borderRadius: 4,
    minWidth: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtn: {
    backgroundColor: '#3F0733',
  },
  submitBtnText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  cancelBtn: {
    backgroundColor: colors.lightGray,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cancelBtnText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  activitiesContainer: {
    marginTop: 12,
  },
  activitiesSummary: {
    alignItems: 'center',
    marginBottom: 12,
  },
  activitiesTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  activitiesSubtitle: {
    fontSize: 14,
    color: colors.textMuted,
  },
  activityTypeSection: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    marginBottom: 12,
    overflow: 'hidden',
  },
  activityTypeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.lightGray,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  activityTypeIcon: {
    width: 24,
    height: 24,
    marginRight: 12,
  },
  activityTypeTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    flex: 1,
  },
  toggleBtn: {
    padding: 8,
  },
  toggleBtnText: {
    fontSize: 18,
    color: colors.textMuted,
  },
  activitiesList: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  activityItemIcon: {
    width: 20,
    height: 20,
    marginRight: 12,
  },
  activityItemContent: {
    flex: 1,
  },
  activityTime: {
    fontSize: 14,
    color: colors.textMuted,
    marginBottom: 2,
  },
  activityType: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
    marginBottom: 2,
  },
  activityDetails: {
    fontSize: 14,
    color: colors.text,
    lineHeight: 20,
  },
  activityActions: {
    flexDirection: 'row',
    gap: 8,
  },
  editBtn: {
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  editBtnText: {
    color: colors.primary,
    fontSize: 16,
  },
  deleteBtn: {
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  deleteBtnText: {
    color: colors.red,
    fontSize: 16,
  },
  actionIcon: {
    width: 16,
    height: 16,
  },
  feedingHeader: {
    backgroundColor: colors.lightYellow,
    borderLeftWidth: 4,
    borderLeftColor: colors.green,
  },
  sleepingHeader: {
    backgroundColor: colors.lightBlue,
    borderLeftWidth: 4,
    borderLeftColor: colors.blue,
  },
  diaperHeader: {
    backgroundColor: colors.lightGreen,
    borderLeftWidth: 4,
    borderLeftColor: colors.orange,
  },
  villageContainer: {
    marginTop: 12,
    width: '100%',
    alignSelf: 'stretch',
    marginHorizontal: -8, // Break out of messagesContent padding
    paddingHorizontal: 8, // Add padding back for content
  },
  villageHeader: {
    alignItems: 'center',
    marginBottom: 12,
  },
  villageTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  villageMemberCard: {
    backgroundColor: 'white',
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 20,
    marginBottom: 15,
    width: '100%',
    alignSelf: 'stretch',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.08,
    shadowRadius: 15,
    elevation: 8,
    position: 'relative',
    overflow: 'hidden',
  },
  memberCardHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  memberType: {
    fontSize: 14,
    color: colors.textMuted,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  memberName: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.primary,
    textAlign: 'center',
  },
  memberImageContainer: {
    alignItems: 'center',
    marginVertical: 20,
  },
  memberImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 4,
    borderColor: colors.primary,
  },
  memberImagePlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.lightGray,
    borderWidth: 4,
    borderColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderIcon: {
    fontSize: 48,
    color: colors.textMuted,
  },
  memberDetails: {
    backgroundColor: colors.lightGray,
    borderRadius: 12,
    padding: 20,
    marginTop: 20,
  },
  detailItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  detailLabel: {
    fontWeight: '600',
    color: colors.textMuted,
    fontSize: 14,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  detailValue: {
    fontWeight: '500',
    color: colors.primary,
    fontSize: 14,
    textAlign: 'right',
    flex: 1,
    marginLeft: 10,
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  modalContainer: {
    backgroundColor: 'white',
    borderRadius: 16,
    width: '90%',
    maxHeight: '90%',
    overflow: 'hidden',
    elevation: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
    flex: 1,
    textAlign: 'center',
  },
  modalCloseButton: {
    padding: 8,
  },
  modalCloseText: {
    fontSize: 24,
    color: colors.textMuted,
  },
  modalContent: {
    padding: 20,
  },
  modalImageContainer: {
    position: 'relative',
    width: '100%',
    height: 300,
    marginBottom: 15,
    borderRadius: 8,
    overflow: 'hidden',
  },
  productMainImage: {
    width: '100%',
    height: '100%',
  },
  modalArrow: {
    position: 'absolute',
    top: '50%',
    transform: [{ translateY: -15 }],
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 20,
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
  },
  modalArrowLeft: {
    left: 10,
  },
  modalArrowRight: {
    right: 10,
  },
  modalArrowText: {
    color: 'white',
    fontSize: 20,
  },
  imageCounter: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 10,
    paddingVertical: 4,
    paddingHorizontal: 10,
    alignItems: 'center',
    zIndex: 1,
  },
  imageCounterText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  imageThumbnails: {
    flexDirection: 'row',
    marginTop: 15,
    paddingVertical: 5,
  },
  imageThumbnail: {
    width: 60,
    height: 60,
    borderRadius: 8,
    marginRight: 10,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  activeThumbnail: {
    borderColor: '#3F0733',
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  activeThumbnailOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  activeThumbnailText: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
  },
  modalProductInfo: {
    marginBottom: 20,
  },
  modalProductTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 5,
  },
  modalProductPrice: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#3F0733',
    marginBottom: 5,
  },
  modalProductDescription: {
    fontSize: 16,
    color: colors.textMuted,
    lineHeight: 22,
    marginBottom: 15,
  },
  variantSection: {
    marginTop: 20,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  variantSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 10,
  },
  variantGroup: {
    marginBottom: 15,
  },
  variantLabel: {
    fontSize: 14,
    color: colors.textMuted,
    marginBottom: 8,
  },
  variantOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  variantOption: {
    backgroundColor: colors.lightGray,
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  variantOptionText: {
    fontSize: 14,
    color: colors.text,
  },
  selectedVariantOption: {
    backgroundColor: '#3F0733',
    borderColor: '#3F0733',
  },
  selectedVariantOptionText: {
    color: 'white',
    fontWeight: '600',
  },
  selectedVariantInfo: {
    backgroundColor: colors.lightGray,
    borderRadius: 12,
    padding: 15,
    marginTop: 15,
    marginBottom: 20,
  },
  selectedVariantTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 10,
  },
  variantDetail: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  variantDetailLabel: {
    fontSize: 14,
    color: colors.textMuted,
  },
  variantDetailValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#3F0733',
  },
  productSpecs: {
    marginTop: 20,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  specsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 10,
  },
  specItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  specLabel: {
    fontSize: 14,
    color: colors.textMuted,
  },
  specValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#3F0733',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 15,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  addToCartButton: {
    backgroundColor: '#3F0733',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 25,
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  addToCartButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  closeModalButton: {
    backgroundColor: colors.lightGray,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 25,
    alignItems: 'center',
    flex: 1,
    marginLeft: 10,
  },
  closeModalButtonText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  thumbnailsContainer: {
    marginTop: 15,
    marginBottom: 20,
  },
  thumbnailsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 8,
  },
  carouselContainer: {
    position: 'relative',
    width: '100%',
    height: 120, // Fixed height for carousel
    backgroundColor: colors.lightGray,
    justifyContent: 'center',
    alignItems: 'center',
  },
  carouselNav: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  carouselDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.textMuted,
    marginHorizontal: 4,
  },
  activeCarouselDot: {
    backgroundColor: colors.primary,
  },
  carouselArrow: {
    position: 'absolute',
    top: '50%',
    transform: [{ translateY: -15 }],
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 20,
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
  },
  carouselArrowLeft: {
    left: 10,
  },
  carouselArrowRight: {
    right: 10,
  },
  carouselArrowText: {
    color: 'white',
    fontSize: 20,
  },
  cartModalContainer: {
    backgroundColor: 'white',
    borderRadius: 16,
    width: '90%',
    maxHeight: '90%',
    overflow: 'hidden',
    elevation: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  cartModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  cartModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
    flex: 1,
    textAlign: 'center',
  },
  cartModalContent: {
    padding: 20,
  },
  emptyCart: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyCartText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 10,
  },
  emptyCartSubtext: {
    fontSize: 16,
    color: colors.textMuted,
    textAlign: 'center',
  },
  cartItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.lightGray,
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
  },
  cartItemImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginRight: 15,
  },
  cartItemDetails: {
    flex: 1,
  },
  cartItemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 5,
  },
  cartItemPrice: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#3F0733',
    marginBottom: 5,
  },
  cartItemVariant: {
    fontSize: 14,
    color: colors.textMuted,
    marginBottom: 3,
  },
  cartItemQuantity: {
    fontSize: 14,
    color: colors.textMuted,
  },
  cartItemRemove: {
    padding: 8,
    borderRadius: 6,
    backgroundColor: colors.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartItemRemoveText: {
    color: 'white',
    fontSize: 18,
  },
  cartModalFooter: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  cartTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  cartTotalLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
  },
  cartTotalAmount: {
    fontSize: 18,
    fontWeight: '600',
    color: '#3F0733',
  },
  checkoutButton: {
    backgroundColor: '#3F0733',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 25,
    alignItems: 'center',
  },
  checkoutButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  checkoutModalContainer: {
    backgroundColor: 'white',
    borderRadius: 16,
    width: '90%',
    maxHeight: '90%',
    overflow: 'hidden',
    elevation: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  checkoutModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  checkoutModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
    flex: 1,
    textAlign: 'center',
  },
  checkoutModalContent: {
    padding: 20,
  },
  checkoutOrderSummary: {
    marginBottom: 20,
  },
  checkoutSectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 15,
  },
  checkoutOrderItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.lightGray,
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
  },
  checkoutOrderItemImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginRight: 15,
  },
  checkoutOrderItemDetails: {
    flex: 1,
  },
  checkoutOrderItemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 5,
  },
  checkoutOrderItemPrice: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#3F0733',
    marginBottom: 5,
  },
  checkoutOrderItemVariant: {
    fontSize: 14,
    color: colors.textMuted,
    marginBottom: 3,
  },
  checkoutOrderItemQuantity: {
    fontSize: 14,
    color: colors.textMuted,
  },
  checkoutTotals: {
    marginTop: 20,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  checkoutTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  checkoutTotalLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
  },
  checkoutTotalValue: {
    fontSize: 18,
    fontWeight: '600',
    color: '#3F0733',
  },
  checkoutModalFooter: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  completeOrderButton: {
    backgroundColor: '#3F0733',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 25,
    alignItems: 'center',
  },
  completeOrderButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});
